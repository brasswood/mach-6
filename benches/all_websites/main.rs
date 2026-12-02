use log::{error, warn};
#[cfg(feature = "detailed_statistics")]
use indexmap::IndexMap;
use mach_6::{self, MatchingContext, Optimizations, get_all_documents_and_selectors, stylesheet_from_selectors};
use mach_6::parse::{ParsedWebsite, get_document_and_selectors, websites_path};
use mach_6::preprocessing::{self, concretize, distribute};
#[cfg(feature = "detailed_statistics")]
use mach_6::structs::Selector;
use scraper::Html;
use selectors::matching::{Statistics, TimingStats};
use selectors::matching::CountingStats;
#[cfg(feature = "detailed_statistics")]
use selectors::matching::SlowMatchStats;
#[cfg(feature = "detailed_statistics")]
use std::cmp::Reverse;
use std::fs;
use std::io;
use std::path::PathBuf;
use std::process::Command;
#[cfg(feature = "detailed_statistics")]
use cssparser::ToCss as _;
use time::OffsetDateTime;

use crate::json::{ReportJson, ReportMetadataJson, ReportSourceJson, WebsiteJson};
use crate::stats::Samples;

mod json;
mod stats;

struct TimedResults<R> {
    total_duration: tsc_timer::Duration,
    samples: Samples<R>,
}

impl<R> TimedResults<R> {
    fn overall_mean(&self) -> tsc_timer::Duration {
        assert!(self.samples.len() != 0, "tried to compute overall mean on result with no samples");
        self.total_duration / u64::try_from(self.samples.len()).unwrap()
    }
}

#[derive(Debug, Clone, Hash, PartialEq, Eq, PartialOrd, Ord, serde::Serialize, serde::Deserialize)]
#[serde(transparent)]
struct SelectorString(String);
#[cfg(feature = "detailed_statistics")]
impl From<&Selector> for SelectorString {
    fn from(value: &Selector) -> Self {
        Self(value.to_css_string())
    }
}

/// A selector's aggregate (i.e. for every element) slow-reject time in
/// each sample
#[cfg(feature = "detailed_statistics")]
#[derive(Clone, Debug, Default)]
struct SelectorSlowRejectSamples {
    aggregate_durations: Samples<tsc_timer::Duration>,
    reject_count: usize,
}

/// Aggregated data for one matching variant in the website report.
///
/// A "variant" here means one of the two selector-matching configurations we
/// compare for a website, such as baseline vs. after preprocessing.
/// This is the per-variant payload consumed by both the HTML report and the
/// per-website JSON output.
#[derive(Clone, Debug)]
struct MatchBenchResult {
    /// The total duration of the benched website
    total_duration: tsc_timer::Duration,
    /// Counting stats of one sample (should be the same accross all samples)
    counting_stats: CountingStats,
    /// Per-sample timing stats
    timing_stats: Samples<TimingStats>,
    /// Phase timings from the fully instrumented sample.
    #[cfg(feature = "detailed_statistics")]
    diagnostic_times: TimingStats,
    /// All slow-rejecting selectors and their aggregate slow-reject durations
    /// for each sample. Sorted in descending order by mean.
    #[cfg(feature = "detailed_statistics")]
    selector_slow_reject_times: IndexMap<SelectorString, SelectorSlowRejectSamples>,
}

impl MatchBenchResult {
    fn new(
        stats: Samples<Statistics>,
        #[cfg(feature = "detailed_statistics")]
        selector_stats: Samples<Vec<(Selector, SlowMatchStats)>>,
        #[cfg(feature = "detailed_statistics")]
        diagnostic_times: TimingStats,
    ) -> Self {
        let counting_stats = stats
            .first()
            .expect("expected at least one sample result")
            .counts;

        let timing_stats = stats
            .map(|stats| stats.times);

        #[cfg(feature = "detailed_statistics")]
        let selector_slow_reject_times = {
        let mut map: IndexMap<SelectorString, SelectorSlowRejectSamples> = IndexMap::new();
        let num_samples = selector_stats.len();
        for (i, selector_sample) in selector_stats.into_iter().enumerate() {
            for (selector, stats) in selector_sample {
                if stats.accepted {
                    continue;
                }
                let selector = SelectorString::from(&selector);
                let measurements = map.entry(selector).or_default();
                measurements.reject_count += 1;
                while measurements.aggregate_durations.len() < i {
                    measurements.aggregate_durations.push(tsc_timer::Duration::default());
                }
                // If this is the first time we have touched the vector at this
                // selector for this sample (samples.len() == i), push a new
                // Duration onto the end. Otherwise, samples.len() == i + 1,
                // which means we have already started building up an aggregate
                // duration for this sample, so just accumulate that. 
                if measurements.aggregate_durations.len() == i {
                    measurements.aggregate_durations.push(stats.duration);
                } else {
                    measurements.aggregate_durations.0[i] += stats.duration;
                }
            }
        }

        for measurements in map.values_mut() {
            while measurements.aggregate_durations.len() < num_samples {
                measurements.aggregate_durations.push(tsc_timer::Duration::default());
            }
        }

        map.sort_unstable_by_key(|_, samples| Reverse(samples.aggregate_durations.mean()));
        map
        };
        MatchBenchResult {
            total_duration: timing_stats.iter().map(|s| s.total_matching).sum(),
            counting_stats,
            timing_stats,
            #[cfg(feature = "detailed_statistics")]
            diagnostic_times,
            #[cfg(feature = "detailed_statistics")]
            selector_slow_reject_times,
        }
    }

    fn mean_duration(&self) -> tsc_timer::Duration {
        self.total_duration / self.timing_stats.len() as u64
    }
}

/// Timing data for the preprocessing stage that sits between the two matching
/// variants in the report.
struct PreprocessingResult {
    /// The substring-indexing results
    indexing: TimedResults<()>,
    /// The total is conversion results. This has `indexing` included in it.
    overall_is_conversion: TimedResults<()>,
    /// The :is() distribution results
    distribution: TimedResults<()>
}
impl PreprocessingResult {
    fn new(indexing: TimedResults<()>, overall_is_conversion: TimedResults<()>, distribution: TimedResults<()>) -> Self {
        Self {
            indexing,
            overall_is_conversion,
            distribution,
        }
    }
    fn mean_indexing(&self) -> tsc_timer::Duration {
        self.indexing.total_duration / self.indexing.samples.len() as u64
    }
    fn mean_is_conversion(&self) -> tsc_timer::Duration {
        self.overall_is_conversion.total_duration / self.overall_is_conversion.samples.len() as u64
    }
    fn mean_non_indexing(&self) -> tsc_timer::Duration {
        self.mean_is_conversion() - self.mean_indexing()
    }
    fn mean_distributing(&self) -> tsc_timer::Duration {
        self.distribution.total_duration / self.distribution.samples.len() as u64
    }
}

/// All report data for one website: the baseline and bless-list matching
/// variants, the preprocessing step, and the post-preprocessing variant.
struct WebsiteResult {
    website: String,
    baseline: MatchBenchResult,
    with_bless_list: MatchBenchResult,
    preprocessing: PreprocessingResult,
    after_preprocessing: MatchBenchResult,
}

const NUM_SAMPLES: u64 = 25;

fn bench_baseline(w: &ParsedWebsite) -> MatchBenchResult {
    bench_website(
        &format!("{} baseline", w.name),
        || (w.fresh_document(), w.get_matcher(Optimizations::from_none())),
    )
}

fn bench_bless_list(w: &ParsedWebsite) -> MatchBenchResult {
    bench_website(
        &format!("{} with bless list", w.name),
        || {
            (
                w.fresh_document(),
                w.get_matcher(Optimizations {
                    universal_bucket_bless_lists: true,
                    ..Optimizations::from_none()
                }),
            )
        },
    )
}

fn main() {
    env_logger::Builder::new().filter_level(log::LevelFilter::Warn).init();
    let git_metadata = match collect_report_git_metadata() {
        Ok(git) => Some(git),
        Err(e) => {
            warn!("Failed to collect git metadata: {}", e);
            None
        },
    };
    let time_start = OffsetDateTime::now_local().unwrap_or_else(|_| OffsetDateTime::now_utc());
    let website_filter: Vec<String> = std::env::args()
        .skip(1) // the executable name
        .filter(|a| !a.starts_with("--"))
        .collect();
    let websites = get_documents(website_filter.iter().map(String::as_str));
    let results = websites.map(|w| {
        let baseline = bench_baseline(&w);
        let with_bless_list = bench_bless_list(&w);
        let selectors = w.get_matcher(Optimizations::from_none()).get_selectors();
        let substrings =
          concretize::substrings_from_selectors(selectors.iter());
        let indexing_results = bench_function(
          &format!("{} indexing", w.name),
          || { concretize::build_substr_selector_index(w.document(), substrings.clone()); },
          NUM_SAMPLES,
        );
        drop(substrings); // Why doesn't the compiler do this automatically? I don't know.
        let overall_is_conversion_results = bench_function(
          &format!("{} :is() conversion", w.name),
          || { concretize::convert_to_is_selectors(w.document(), &selectors); },
          NUM_SAMPLES,
        );
        let is = concretize::convert_to_is_selectors(w.document(), &selectors);
        let distribute = || {
            let _: Vec<_> = is
                .iter()
                .flat_map(distribute::DistributedSelectors::from_selector)
                .collect();
        };
        let distributing_results = bench_function(
            &format!("{} :is() distribution", w.name),
            distribute,
            NUM_SAMPLES,
        );
        let preprocessed_selectors = preprocessing::preprocess(w.document(), &selectors);
        let (preprocessed_stylesheet, preprocessed_lock) =
            stylesheet_from_selectors(preprocessed_selectors.iter());
        let after_preprocessing = bench_website(
            &format!("{} after preprocessing", w.name),
            || {
                (
                    w.fresh_document(),
                    MatchingContext::new(
                        std::iter::once(&preprocessed_stylesheet),
                        preprocessed_lock.clone(),
                        Optimizations::from_none(),
                    ),
                )
            },
        );
        let result = WebsiteResult {
            website: w.name,
            baseline,
            with_bless_list,
            preprocessing: PreprocessingResult::new(
                indexing_results,
                overall_is_conversion_results,
                distributing_results,
            ),
            after_preprocessing,
        };
        result
    });
    let websites_json = results
        .map(|res| WebsiteJson::from(&res))
        .collect::<Vec<_>>();

    let time_end = OffsetDateTime::now_local().unwrap_or_else(|_| OffsetDateTime::now_utc());
    let metadata = ReportMetadataJson::new(report_source_from_env(), git_metadata, time_start, time_end);

    let report_json = ReportJson {
        metadata,
        websites: websites_json,
    };

    match fs::create_dir_all(&report_dir()) {
        Ok(()) => (),
        Err(e) => {
            error!("Failed to create report directory: {e}");
            return
        },
    };
    let report_json_result = write_report_json(&report_json);
    let html_result = copy_html_js();
    match report_json_result.and(html_result)
    {
        Ok(()) => eprintln!("Wrote report to {}", report_dir().display()),
        Err(e) => error!("{e}"),
    };
}

fn bench_website<F>(benchmark_name: &str, setup: F) -> MatchBenchResult
where
    F: Fn() -> (Html, MatchingContext),
{
    #[cfg(feature = "detailed_statistics")]
    let mut diagnostics = None;
    let overall_stats = bench_self_timing_function(
        benchmark_name,
        |sample| {
            let (document, matching_context) = setup();
            let collect = cfg!(feature = "detailed_statistics") && sample == Some(NUM_SAMPLES / 2);
            let (_, overall_stats, _selector_stats) =
                mach_6::match_selectors_with_style_sharing(document, matching_context, collect);
            #[cfg(feature = "detailed_statistics")]
            let mut overall_stats = overall_stats;
            #[cfg(feature = "detailed_statistics")]
            if collect {
                let times = overall_stats.times;
                diagnostics = Some((times, _selector_stats.expect("selector stats were requested")));
                // Charge the measured traversal to the overall mean, but do not
                // average its phase breakdown together with unmeasured phases.
                overall_stats.times = TimingStats {
                    total_matching: times.total_matching,
                    building_stylist: times.building_stylist,
                    ..TimingStats::default()
                };
            }
            (overall_stats.times.total_matching, overall_stats)
        },
        NUM_SAMPLES,
    );
    #[cfg(feature = "detailed_statistics")]
    {
        let (times, selectors) = diagnostics.expect("one timed sample collected diagnostics");
        MatchBenchResult::new(overall_stats, Samples::from_vec(vec![selectors]), times)
    }
    #[cfg(not(feature = "detailed_statistics"))]
    MatchBenchResult::new(overall_stats)
}

fn get_documents<'a>(website_filter: impl Iterator<Item = &'a str> + 'a) -> Box<dyn Iterator<Item = ParsedWebsite> + 'a> {
    let mut website_filter = website_filter.peekable();
    if website_filter.peek().is_some() {
        let websites = website_filter.map(|website_name| {
            let website_location = websites_path().join(website_name);
            match get_document_and_selectors(&website_location) {
                Ok(Some(website)) => website,
                Ok(None) => {
                    eprintln!("{} is not a directory or contains no html files.", website_location.display());
                    std::process::exit(1);
                },
                Err(e) => {
                    error!("Could not parse website at {}: {}", website_location.display(), e);
                    std::process::exit(1);
                },
            }
        });
        Box::new(websites)
    } else {
        let res = match get_all_documents_and_selectors(&websites_path()) {
            Ok(websites) => {
                websites.filter_map(|website_result| {
                    match website_result {
                        Ok(website) => Some(website),
                        Err(e) => {
                            error!("Could not parse website at {}: {}", e.path.as_deref().unwrap().display(), e);
                            None
                        }
                    }
                })
            },
            Err(e) => {
                error!("Could not get websites from {}: {}", websites_path().display(), e);
                std::process::exit(1);
            }
        };
        Box::new(res)
    }
}

fn bench_function<F, R>(name: &str, func: F, num_samples: u64) -> TimedResults<R>
where
    F: Fn() -> R,
{
    const WARM_UP_ITERATIONS: usize = 100;
    const WARM_UP_TIME: std::time::Duration = std::time::Duration::from_millis(500);
    let mut samples_vec = Vec::with_capacity(num_samples as usize);
    eprint!("Benchmarking {name}...warming up for {} seconds...", WARM_UP_TIME.as_secs_f32());
    warm_up_time(&WARM_UP_TIME, &func);
    eprint!("measuring {num_samples} samples...");
    let start = tsc_timer::Start::now();
    for _ in 0..num_samples {
      samples_vec.push(func());
    }
    let total_duration = start.elapsed();
    eprintln!("done. ({}, {} total)", format_duration(total_duration / num_samples), format_duration(total_duration));
    TimedResults {
        total_duration,
        samples: Samples::from_vec(samples_vec),
    }
}

/// F should return `(info_time, R)` where `info_time` is the time that should be reported to the stdout during benchmarking, and R is the full result to collect as a sample.
fn bench_self_timing_function<F, R>(
    name: &str,
    mut func: F,
    num_samples: u64,
) -> Samples<R>
where
    F: FnMut(Option<u64>) -> (tsc_timer::Duration, R),
{
    const WARM_UP_TIME: std::time::Duration = std::time::Duration::from_millis(500);
    let mut samples_vec = Vec::with_capacity(num_samples as usize);
    eprint!("Benchmarking {name}...warming up for {} seconds...", WARM_UP_TIME.as_secs_f32());
    warm_up_time(&WARM_UP_TIME, || {
        func(None);
    });
    eprint!("measuring {num_samples} samples...");
    let mut total_duration = tsc_timer::Duration::from_cycles(0);
    for sample in 0..num_samples {
        let (info_time, result) = func(Some(sample));
        samples_vec.push(result);
        total_duration += info_time;
    }
    eprintln!("done. ({}, {} total)", format_duration(total_duration / num_samples), format_duration(total_duration));
    Samples::from_vec(samples_vec)
}

fn warm_up_iterations<F, R>(warm_up_iterations: usize, func: F)
where
    F: Fn() -> R
{
    for _ in 0..warm_up_iterations {
        func();
    }
}

fn warm_up_time<F, R>(warm_up_time: &std::time::Duration, mut func: F) -> usize
where
    F: FnMut() -> R
{
    let mut num_iterations = 0;
    let start = std::time::Instant::now();
    while start.elapsed() < *warm_up_time {
        func();
        num_iterations += 1;
    }
    num_iterations
}

fn sample_here<F, R>(num_iterations: usize, func: F)
where
    F: Fn() -> R
{
    for _ in 0..num_iterations {
        func();
    }
}

fn format_duration(duration: tsc_timer::Duration) -> String {
    let (multiplier, divisor) = if duration.cycles() >= 1_000_000_000_000 {
        ("T", 1_000_000_000_000.0)
    } else if duration.cycles() >= 1_000_000_000 {
        ("B", 1_000_000_000.0)
    } else if duration.cycles() >= 1_000_000 {
        ("M", 1_000_000.0)
    } else if duration.cycles() >= 1_000 {
        ("K", 1_000.0)
    } else {
        ("", 1.0)
    };
    format!("{:.3}{} cycles", duration.cycles() as f64 / divisor, multiplier)
}

fn report_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("target")
        .join("all_websites_report")
}

fn report_source_from_env() -> ReportSourceJson {
    match std::env::var("NIGHTLY").ok().as_deref() {
        Some("1") => ReportSourceJson::Nightly,
        _ => ReportSourceJson::Local,
    }
}

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(transparent)]
struct CommitHash(String);

struct ReportGitMetadata {
    commit_hash: CommitHash,
    tagline: String,
    message: String,
    dirty: bool,
    branch: Option<String>,
}

fn collect_report_git_metadata() -> io::Result<ReportGitMetadata> {
    Ok(ReportGitMetadata {
        commit_hash: CommitHash(git_output(&["rev-parse", "HEAD"])?),
        tagline: git_output(&["show", "-s", "--format=%s", "HEAD"])?,
        message: git_output(&["show", "-s", "--format=%b", "HEAD"])?,
        dirty: git_is_dirty()?,
        branch: {
            let branch = git_output(&["branch", "--show-current"])?;
            let trimmed = branch.trim().to_owned();
            (!trimmed.is_empty()).then_some(trimmed)
        },
    })
}

fn git_output(args: &[&str]) -> io::Result<String> {
    let output = Command::new("git")
        .args(args)
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .output()?;
    if !output.status.success() {
        return Err(io::Error::other(format!(
            "git {} failed with status {}",
            args.join(" "),
            output.status,
        )));
    }
    let stdout = String::from_utf8(output.stdout)
        .map_err(|err| io::Error::new(io::ErrorKind::InvalidData, err))?;
    let trimmed = stdout.trim().to_owned();
    Ok(trimmed)
}

fn git_is_dirty() -> io::Result<bool> {
    let status = Command::new("git")
        .args(["diff-index", "--quiet", "--ignore-submodules=none", "HEAD", "--"])
        .current_dir(env!("CARGO_MANIFEST_DIR"))
        .status()?;

    match status.code() {
        Some(0) => Ok(false),
        Some(1) => Ok(true),
        _ => Err(io::Error::other(format!(
            "git diff-index failed with status {status}"
        ))),
    }
}

fn write_report_json(json: &ReportJson) -> io::Result<()> {
    let report_json = serde_json::to_string_pretty(json)
        .map_err(|err|
            io::Error::new(io::ErrorKind::InvalidData, format!("Failed to serialize report.json: {err}"))
        )?;
    fs::write(report_dir().join("report.json"), report_json)
        .map_err(|err|
            io::Error::new(err.kind(), format!("Failed to write report.json: {err}"))
        )?;
    Ok(())
}

fn copy_html_js() -> io::Result<()> {
    let report_dir = report_dir();
    fs::copy(
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("benches").join("all_websites").join("ui").join("report.html"),
        report_dir.join("index.html"),
    )
        .map_err(|err|
            io::Error::new(err.kind(), format!("Failed to copy report.html to index.html: {err}"))
        )?;
    fs::copy(
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("target").join("all_websites_ui").join("report.js"),
        report_dir.join("report.js"),
    )
        .map_err(|err|
            io::Error::new(err.kind(), format!("Failed to copy compiled report.js: {err}"))
        )?;
    Ok(())
}

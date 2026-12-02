use serde::{Deserialize, Serialize};
use time::format_description::well_known::{iso8601, Iso8601};

use super::*;

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct ReportJson {
    pub(crate) metadata: ReportMetadataJson,
    pub(crate) websites: Vec<WebsiteJson>,
}

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum ReportSourceJson {
    Nightly,
    Local,
}

const CONFIG: iso8601::EncodedConfig = iso8601::Config::DEFAULT
    .set_time_precision(iso8601::TimePrecision::Second { decimal_digits: None })
    .encode();
const FORMAT: Iso8601<CONFIG> = Iso8601::<CONFIG>;

time::serde::format_description!(rfc3339_nodecimal, OffsetDateTime, FORMAT);

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct ReportMetadataJson {
    #[serde(with = "rfc3339_nodecimal")]
    pub(crate) time_start: time::OffsetDateTime,
    #[serde(with = "rfc3339_nodecimal")]
    pub(crate) time_end: time::OffsetDateTime,
    pub(crate) report_source: ReportSourceJson,
    pub(crate) commit_hash: Option<CommitHash>,
    pub(crate) tagline: Option<String>,
    pub(crate) message: Option<String>,
    pub(crate) dirty: Option<bool>,
    pub(crate) branch: Option<String>,
}

impl ReportMetadataJson {
    pub(crate) fn new(
        report_source: ReportSourceJson,
        git_metadata: Option<ReportGitMetadata>,
        time_start: time::OffsetDateTime,
        time_end: time::OffsetDateTime
    ) -> Self {
        match git_metadata {
            Some(git) => Self {
                time_start,
                time_end,
                report_source,
                commit_hash: Some(git.commit_hash),
                tagline: Some(git.tagline),
                message: Some(git.message),
                dirty: Some(git.dirty),
                branch: git.branch,
            },
            None => Self {
                time_start,
                time_end,
                report_source,
                commit_hash: None,
                tagline: None,
                message: None,
                dirty: None,
                branch: None,
            }
        }
    }
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct WebsiteJson {
    pub(crate) website: String,
    pub(crate) summary: overall_summary::SummaryJson,
    pub(crate) selector_slow_rejects_summary: selector_summary::SelectorsSummaryJson,
    pub(crate) samples: samples::SamplesJson,
}

impl From<&WebsiteResult> for WebsiteJson {
    fn from(value: &WebsiteResult) -> Self {
        Self {
            website: value.website.clone(),
            summary: overall_summary::SummaryJson::from(value),
            selector_slow_rejects_summary: selector_summary::SelectorsSummaryJson::from(value),
            samples: samples::SamplesJson::from(value),
        }
    }
}

mod overall_summary {
    use serde::{Deserialize, Serialize};

    use crate::WebsiteResult;

    use super::{MatchBenchResult, PreprocessingResult, Samples, TimingStats};
    use super::CountingStats;

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct SummaryJson {
        pub(crate) baseline: BenchmarkRunSummaryJson,
        pub(crate) with_bless_list: BenchmarkRunSummaryJson,
        pub(crate) preprocessing: PreprocessingSummaryJson,
        pub(crate) after_preprocessing: BenchmarkRunSummaryJson,
    }

    impl From<&WebsiteResult> for SummaryJson {
        fn from(value: &WebsiteResult) -> Self {
            Self {
                baseline: BenchmarkRunSummaryJson::from(&value.baseline),
                with_bless_list: BenchmarkRunSummaryJson::from(&value.with_bless_list),
                preprocessing: PreprocessingSummaryJson::from(&value.preprocessing),
                after_preprocessing: BenchmarkRunSummaryJson::from(&value.after_preprocessing),
            }
        }
    }

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct PreprocessingSummaryJson {
        pub(crate) mean_indexing_cycles: u64,
        pub(crate) mean_is_conversion_cycles: u64,
        pub(crate) mean_distributing_cycles: u64,
    }

    impl From<&PreprocessingResult> for PreprocessingSummaryJson {
        fn from(value: &PreprocessingResult) -> Self {
            Self {
                mean_indexing_cycles: value.mean_indexing().cycles(),
                mean_is_conversion_cycles: value.mean_is_conversion().cycles(),
                mean_distributing_cycles: value.mean_distributing().cycles(),
            }
        }
    }

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct BenchmarkRunSummaryJson {
        pub(crate) mean_cycles: u64,
        pub(crate) counts: CountingStatsJson,
        pub(crate) times: TimingStatsJson,
        /// One instrumented pass, not a mean of the uninstrumented timing samples.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        pub(crate) diagnostic_times: Option<TimingsJsonBody>,
    }

    impl From<&MatchBenchResult> for BenchmarkRunSummaryJson {
        fn from(value: &MatchBenchResult) -> Self {
            Self {
                mean_cycles: value.mean_duration().cycles(),
                counts: CountingStatsJson::from(value.counting_stats),
                times: TimingStatsJson::from(&value.timing_stats),
                #[cfg(feature = "detailed_statistics")]
                diagnostic_times: Some(TimingsJsonBody::from(value.diagnostic_times)),
                #[cfg(not(feature = "detailed_statistics"))]
                diagnostic_times: None,
            }
        }
    }

    #[derive(Clone, Copy, Serialize, Deserialize)]
    pub(crate) struct CountingStatsJson {
        #[serde(default)]
        pub(crate) num_elements: usize,
        #[serde(default)]
        pub(crate) num_selectors: usize,
        pub(crate) sharing_instances: usize,
        #[serde(default)]
        pub(crate) sharing_misses: usize,
        #[serde(default)]
        pub(crate) sharing_accepts: usize,
        pub(crate) selector_map_hits: usize,
        #[serde(default)]
        pub(crate) tail_selector_map_hits: usize,
        #[serde(default)]
        pub(crate) bless_list_hits: usize,
        pub(crate) fast_rejects: usize,
        pub(crate) slow_rejects: usize,
        pub(crate) slow_accepts: usize,
    }

    impl From<CountingStats> for CountingStatsJson {
        fn from(value: CountingStats) -> Self {
            Self {
                num_elements: value.num_elements,
                num_selectors: value.num_selectors,
                sharing_instances: value.sharing_instances,
                sharing_misses: value.sharing_misses,
                sharing_accepts: value.sharing_accepts,
                selector_map_hits: value.selector_map_hits,
                tail_selector_map_hits: value.tail_selector_map_hits,
                bless_list_hits: value.bless_list_hits,
                fast_rejects: value.fast_rejects + value.activation_fast_rejects,
                slow_rejects: value.slow_rejects + value.activation_slow_rejects,
                slow_accepts: value.slow_accepts + value.activation_slow_accepts,
            }
        }
    }

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct TimingStatsJson {
        pub(crate) means: TimingsJsonBody,
        pub(crate) stddevs: TimingsJsonBody,
    }

    impl From<&Samples<TimingStats>> for TimingStatsJson {
        fn from(value: &Samples<TimingStats>) -> Self {
            Self {
                means: TimingsJsonBody::from(value.mean()),
                stddevs: TimingsJsonBody::from(value.stddev()),
            }
        }
    }

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct TimingsJsonBody {
        pub(crate) building_stylist_cycles: u64,
        pub(crate) total_matching_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) updating_bloom_filter_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) slow_rejecting_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) slow_accepting_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) checking_bloom_filter_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) checking_style_sharing_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) inserting_into_sharing_cache_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) querying_selector_map_cycles: u64,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "is_zero")]
        pub(crate) querying_activation_selector_map_cycles: u64,
    }

    #[cfg(feature = "detailed_statistics")]
    fn is_zero(cycles: &u64) -> bool {
        *cycles == 0
    }

    impl From<TimingStats> for TimingsJsonBody {
        fn from(timing_stats: TimingStats) -> Self {
            Self {
                building_stylist_cycles: timing_stats.building_stylist.cycles(),
                total_matching_cycles: timing_stats.total_matching.cycles(),
                #[cfg(feature = "detailed_statistics")]
                updating_bloom_filter_cycles: timing_stats.updating_bloom_filter.cycles(),
                #[cfg(feature = "detailed_statistics")]
                slow_rejecting_cycles: timing_stats.slow_rejecting.cycles(),
                #[cfg(feature = "detailed_statistics")]
                slow_accepting_cycles: timing_stats.slow_accepting.cycles(),
                #[cfg(feature = "detailed_statistics")]
                checking_bloom_filter_cycles: timing_stats.checking_bloom_filter.cycles(),
                #[cfg(feature = "detailed_statistics")]
                checking_style_sharing_cycles: timing_stats.checking_style_sharing.cycles(),
                #[cfg(feature = "detailed_statistics")]
                inserting_into_sharing_cache_cycles: timing_stats.inserting_into_sharing_cache.cycles(),
                #[cfg(feature = "detailed_statistics")]
                querying_selector_map_cycles: timing_stats.querying_selector_map.cycles(),
                #[cfg(feature = "detailed_statistics")]
                querying_activation_selector_map_cycles: timing_stats
                    .querying_activation_selector_map
                    .cycles(),
            }
        }
    }
}

mod selector_summary {
    use std::collections::HashMap;

    use serde::{Deserialize, Serialize};

    use crate::WebsiteResult;

    use super::SelectorString;
    #[cfg(feature = "detailed_statistics")]
    use super::SelectorSlowRejectSamples;
    #[cfg(feature = "detailed_statistics")]
    use indexmap::IndexMap;

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct SelectorsSummaryJson {
        pub(crate) baseline: SelectorStatsJson,
        pub(crate) with_bless_list: SelectorStatsJson,
        pub(crate) after_preprocessing: SelectorStatsJson,
    }

    impl From<&WebsiteResult> for SelectorsSummaryJson {
        fn from(_value: &WebsiteResult) -> Self {
            Self {
                #[cfg(feature = "detailed_statistics")]
                baseline: SelectorStatsJson::from(&_value.baseline.selector_slow_reject_times),
                #[cfg(not(feature = "detailed_statistics"))]
                baseline: SelectorStatsJson::default(),
                #[cfg(feature = "detailed_statistics")]
                with_bless_list: SelectorStatsJson::from(&_value.with_bless_list.selector_slow_reject_times),
                #[cfg(not(feature = "detailed_statistics"))]
                with_bless_list: SelectorStatsJson::default(),
                #[cfg(feature = "detailed_statistics")]
                after_preprocessing: SelectorStatsJson::from(&_value.after_preprocessing.selector_slow_reject_times),
                #[cfg(not(feature = "detailed_statistics"))]
                after_preprocessing: SelectorStatsJson::default(),
            }
        }
    }

    #[derive(Clone, Default, Serialize, Deserialize)]
    pub(crate) struct SelectorStatsJson {
        pub(crate) means_cycles: HashMap<SelectorString, u64>,
        pub(crate) stddevs_cycles: HashMap<SelectorString, u64>,
        pub(crate) slow_reject_counts: HashMap<SelectorString, usize>,
    }

    #[cfg(feature = "detailed_statistics")]
    impl From<&IndexMap<SelectorString, SelectorSlowRejectSamples>> for SelectorStatsJson {
        fn from(value: &IndexMap<SelectorString, SelectorSlowRejectSamples>) -> Self {
            Self {
                means_cycles: value
                    .iter()
                    .map(|(selector, samples)| (selector.clone(), samples.aggregate_durations.mean().cycles()))
                    .collect(),
                stddevs_cycles: value
                    .iter()
                    .map(|(selector, samples)| (selector.clone(), samples.aggregate_durations.stddev().cycles()))
                    .collect(),
                slow_reject_counts: value
                    .iter()
                    .map(|(selector, samples)| (selector.clone(), samples.reject_count))
                    .collect(),
            }
        }
    }
}

mod samples {
    use tsc_timer::Duration;
    use std::collections::HashMap;

    use selectors::matching::TimingStats;
    use serde::{Deserialize, Serialize};

    use crate::{MatchBenchResult, SelectorString, WebsiteResult};

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct SamplesJson {
        pub(crate) baseline: TimingsSamplesJson,
        pub(crate) with_bless_list: TimingsSamplesJson,
        pub(crate) after_preprocessing: TimingsSamplesJson,
    }

    impl From<&WebsiteResult> for SamplesJson {
        fn from(value: &WebsiteResult) -> Self {
            Self {
                baseline: TimingsSamplesJson::from(&value.baseline),
                with_bless_list: TimingsSamplesJson::from(&value.with_bless_list),
                after_preprocessing: TimingsSamplesJson::from(&value.after_preprocessing),
            }
        }
    }

    #[derive(Clone, Serialize, Deserialize)]
    pub(crate) struct TimingsSamplesJson {
        pub(crate) building_stylist_cycles: Vec<u64>,
        pub(crate) total_matching_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) updating_bloom_filter_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) slow_rejecting_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) slow_accepting_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) checking_bloom_filter_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) checking_style_sharing_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) inserting_into_sharing_cache_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) querying_selector_map_cycles: Vec<u64>,
        #[cfg(feature = "detailed_statistics")]
        #[serde(default, skip_serializing_if = "all_zero")]
        pub(crate) querying_activation_selector_map_cycles: Vec<u64>,
        pub(crate) selector_slow_rejects_cycles: Option<HashMap<SelectorString, Vec<u64>>>,
    }

    #[cfg(feature = "detailed_statistics")]
    fn all_zero(cycles: &[u64]) -> bool {
        cycles.iter().all(|&cycles| cycles == 0)
    }

    impl From<&MatchBenchResult> for TimingsSamplesJson {
        fn from(value: &MatchBenchResult) -> Self {
            // Codex taught me this `project` trick!
            let get_cycles_samples = |project: fn(&TimingStats) -> Duration| -> Vec<u64> {
                value
                    .timing_stats
                    .iter()
                    .map(|sample| project(sample).cycles())
                    .collect()
            };
            Self {
                building_stylist_cycles: get_cycles_samples(|timing_stats| timing_stats.building_stylist),
                total_matching_cycles: get_cycles_samples(|timing_stats| timing_stats.total_matching),
                #[cfg(feature = "detailed_statistics")]
                updating_bloom_filter_cycles: get_cycles_samples(|timing_stats| timing_stats.updating_bloom_filter),
                #[cfg(feature = "detailed_statistics")]
                slow_rejecting_cycles: get_cycles_samples(|timing_stats| timing_stats.slow_rejecting),
                #[cfg(feature = "detailed_statistics")]
                slow_accepting_cycles: get_cycles_samples(|timing_stats| timing_stats.slow_accepting),
                #[cfg(feature = "detailed_statistics")]
                checking_bloom_filter_cycles: get_cycles_samples(|timing_stats| timing_stats.checking_bloom_filter),
                #[cfg(feature = "detailed_statistics")]
                checking_style_sharing_cycles: get_cycles_samples(|timing_stats| timing_stats.checking_style_sharing),
                #[cfg(feature = "detailed_statistics")]
                inserting_into_sharing_cache_cycles: get_cycles_samples(|timing_stats| timing_stats.inserting_into_sharing_cache),
                #[cfg(feature = "detailed_statistics")]
                querying_selector_map_cycles: get_cycles_samples(|timing_stats| timing_stats.querying_selector_map),
                #[cfg(feature = "detailed_statistics")]
                querying_activation_selector_map_cycles: get_cycles_samples(|timing_stats| {
                    timing_stats.querying_activation_selector_map
                }),
                #[cfg(not(feature = "serialize_selector_samples"))]
                selector_slow_rejects_cycles: None,
                #[cfg(feature = "serialize_selector_samples")]
                selector_slow_rejects_cycles: Some(value
                    .selector_slow_reject_times
                    .iter()
                    .map(|row| {
                        (
                            row.selector.clone(),
                            row.aggregate_durations
                                .iter()
                                .map(Duration::cycles)
                                .collect(),
                        )
                    })
                    .collect()
                ),
            }
        }
    }
}

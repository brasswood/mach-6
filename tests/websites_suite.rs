/* Copyright 2025 Andrew Riachi
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
use std::{collections::{BTreeSet, HashSet}, fmt::Write as _, path::{Path, PathBuf}, sync::atomic::{AtomicBool, Ordering}};
use html5ever::{LocalName, QualName, ns};
use mach_6::{Algorithm, match_selectors, parse::{ParsedWebsite, get_document_and_selectors, get_websites_dirs, websites_path}, result::{Error, IntoResultExt, Result}, structs::{borrowed::DocumentMatches, element_id, owned::OwnedDocumentMatches, ser::{DebugSerDocumentMatches, SerDocumentMatches}, set::SetDocumentMatches}};
use insta;
use parking_lot::Mutex;
use rayon::prelude::*;
use scraper::{ElementRef, Html, Node};
use selectors::matching::TimingStats;
use style::Atom;
use test_log::test;

const ALGORITHMS: [Algorithm; 6] = [
    Algorithm::WithBloomFilter,
    // Algorithm::WithPreorderStyleSharing,
    Algorithm::WithBlessList,
    Algorithm::WithUniversalBucketBlessList,
    Algorithm::WithIsConversion,
    Algorithm::WithDistribution,
    Algorithm::Mach7,
];

#[derive(Copy, Clone, Debug, PartialEq, Eq, Hash)]
enum Speed {
    Slow,
    Quick,
    Rapid,
}

const RAPID_FILTER: &str = "amazon.com,cnn.com,shopify.com,youtube.com";

fn website_paths_for_tests() -> Result<Vec<Result<PathBuf>>> {
    let filter = match std::env::var("MACH6_WEBSITE_FILTER") {
        Ok(filter) => filter,
        Err(std::env::VarError::NotPresent) => String::new(),
        Err(std::env::VarError::NotUnicode(filter)) => {
            return Err(Error::other(format!("MACH6_WEBSITE_FILTER was not valid unicode: {filter:?}")));
        }
    };
    website_paths_for_tests_inner(&websites_path(), &filter)
}

fn website_paths_for_tests_inner(websites_path: &Path, filter: &str) -> Result<Vec<Result<PathBuf>>> {
    let paths = get_websites_dirs(&websites_path, &filter)?;
    if paths.is_empty() {
        return Err(Error::other(format!("No websites to test.")));
    }
    Ok(paths)
}

fn annotated_html(document: &Html) -> String {
    let mut debug_document = Html::parse_document(&document.html());
    let attr_name = QualName::new(None, ns!(), LocalName::from("data-mach6-id"));
    let element_ids: Vec<_> = debug_document
        .tree
        .nodes()
        .filter_map(ElementRef::wrap)
        .map(|element| (element.id(), element_id(element)))
        .collect();
    for (node_id, id) in element_ids {
        let mut node = debug_document.tree.get_mut(node_id).expect("node should still exist");
        let Node::Element(element) = node.value() else {
            continue;
        };
        element.attrs.push((attr_name.clone(), Atom::from(id.to_string())));
    }
    debug_document.html()
}

fn compare_with_naive(
    website_name: &str,
    input: &ParsedWebsite,
    naive_result: Option<&DocumentMatches>, // None if quick test
    ser_naive_result: &SerDocumentMatches,
    debug_naive_result: Option<&DebugSerDocumentMatches>, // None if quick test
    algorithm: Algorithm,
    equality_failures_alg_path: &Path
) -> Result<bool> {
    if naive_result.is_none() && matches!(algorithm, Algorithm::Mach7) {
        panic!("Passed None for naive_result when algorithm was mach_7; this will be too slow!");
    }
    let (_name, result, _stats) = mach_6::do_website(input, algorithm, naive_result);
    let ser_result = SerDocumentMatches::from(&result);
    if ser_result != *ser_naive_result {
        let website_folder = equality_failures_alg_path.join(website_name);
        std::fs::create_dir_all(&website_folder).into_result(Some(website_folder.clone()))?;
        let annotated_html_path = website_folder.join(format!("{website_name}.debug.html"));
        std::fs::write(&annotated_html_path, annotated_html(input.document()))
            .into_result(Some(annotated_html_path))?;
        for (algorithm, ser_result, debug_result) in [(Algorithm::Naive, ser_naive_result, debug_naive_result), (algorithm, &ser_result, Some(&DebugSerDocumentMatches::from(&result)))] {
            let toml_path = website_folder.join(format!("{website_name}.{algorithm}.toml"));
            let contents = toml::to_string_pretty(&ser_result).unwrap(); // TODO: make a mach_6::Result and propagate instead of unwrapping
            std::fs::write(&toml_path, contents).into_result(Some(toml_path))?;

            if let Some(debug_result) = debug_result { // We can't (for now) get DebugSerDocumentMatches from the naive algorithm if we're quick testing because it requires SetDocumentMatches, which we can't get directly from SerDocumentMatches
                let debug_toml_path = website_folder.join(format!("{website_name}.{algorithm}.debug.toml"));
                let debug_contents = toml::to_string_pretty(&debug_result).unwrap(); // TODO: make a mach_6::Result and propagate instead of unwrapping
                std::fs::write(&debug_toml_path, debug_contents).into_result(Some(debug_toml_path))?;
            }
        }
        Ok(false)
    } else {
        Ok(true)
    }
}

fn all_algorithms_correct_inner(speed: Speed) -> Result<()> {
    let workspace = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let equality_failures_rel = PathBuf::from("tests/equality_failures");
    let equality_failures_alg = |algorithm: Algorithm| -> PathBuf {
        workspace.join(&equality_failures_rel).join(format!("{algorithm}"))
    };

    let quick = speed != Speed::Slow;
    let website_paths = if let Speed::Rapid = speed {
        website_paths_for_tests_inner(&websites_path(), RAPID_FILTER)
    } else {
        website_paths_for_tests()
    }?;
    let algorithms: Vec<_> = if quick {
        // we won't test mach_7 in case of quick_test, because that will require a naive DocumentMatches which can currently only be gotten by running the slow match_selectors function
        ALGORITHMS.into_iter().filter(|alg| !matches!(alg, Algorithm::Mach7)).collect()
    } else {
        ALGORITHMS.to_vec()
    }.into_iter().map(|alg| (alg, Mutex::new(Vec::new()))).collect();
    // start with a clean slate
    for (algorithm, _) in &algorithms {
        let path = equality_failures_alg(*algorithm);
        match std::fs::remove_dir_all(&path) {
            Err(e) if matches!(e.kind(), std::io::ErrorKind::NotFound) => (),
            other => other.into_result(Some(path.clone()))?
        };
        std::fs::create_dir_all(&path).into_result(Some(path))?;
    }
    let naive_changed_websites = Mutex::new(Vec::new());
    let _: Vec<()> = website_paths
        .into_par_iter()
        .map(|path| {
            // 1.1. Compute naive result
            let Some(website) = get_document_and_selectors(&path?)? else { return Ok(()); };
            let naive_selectors = website
                .get_matcher(mach_6::Optimizations::from_none())
                .get_selectors();
            let naive_result: Option<DocumentMatches<'_>>;
            let ser_naive_result: SerDocumentMatches;
            let debug_naive_result: Option<DebugSerDocumentMatches>;
            if quick {
                naive_result = None;
                let snapshot = insta::Snapshot::from_file(
                    &websites_path().join("snapshots").join("websites_suite__".to_owned() + website.name.as_str() + ".snap")
                ).unwrap();
                let contents = snapshot.as_text().unwrap().to_string();
                ser_naive_result = toml::from_str(&contents).unwrap();
                debug_naive_result = None;
            } else {
                let naive_result_inner = match_selectors(website.document(), &naive_selectors);
                let set_naive_result = SetDocumentMatches::from(OwnedDocumentMatches::from(&naive_result_inner));
                naive_result = Some(naive_result_inner);
                ser_naive_result = SerDocumentMatches::from(&set_naive_result);
                debug_naive_result = Some(DebugSerDocumentMatches::from(&set_naive_result));
                // 1.2. Check naive result with insta
                let naive_ok = std::panic::catch_unwind(|| {
                    insta::with_settings!({ snapshot_path => websites_path().join("snapshots")}, {
                        insta::assert_toml_snapshot!(website.name.as_str(), ser_naive_result);
                    });
                }).is_ok();
                if !naive_ok {
                    naive_changed_websites.lock().push(website.name.clone());
                }
            };
            // 2. Check algorithms against naive result
            for (algorithm, failed_websites) in &algorithms {
                // Here's the bit that does the actual work
                if !compare_with_naive(
                    &website.name,
                    &website,
                    naive_result.as_ref(),
                    &ser_naive_result,
                    debug_naive_result.as_ref(),
                    *algorithm,
                    &equality_failures_alg(*algorithm)
                )? {
                    failed_websites.lock().push(website.name.clone());
                }
            }
            Ok(())
        })
        .collect::<Result<_>>()?;
    // clean up, leaving only failures
    let algorithms: Vec<_> = algorithms.into_iter().map(|(alg, failed_websites)| (alg, failed_websites.into_inner())).collect();
    for (algorithm, failed_websites) in &algorithms {
        if failed_websites.is_empty() {
            let path = equality_failures_alg(*algorithm);
            std::fs::remove_dir(&path).into_result(Some(path))?;
        }
    }
    let mut msg = String::new();
    let mut should_panic = false;
    let mut naive_changed_websites = naive_changed_websites.into_inner();
    if !naive_changed_websites.is_empty() {
        naive_changed_websites.sort_unstable();
        should_panic = true;
        writeln!(
            &mut msg,
            "Some insta snapshots have changed. The changed websites are {}. See {} for details.",
            naive_changed_websites.join(", "),
            websites_path().display(),
        ).unwrap();
    }
    if algorithms.iter().any(|(_, failed_websites)| !failed_websites.is_empty()) {
        should_panic = true;
        let failed_websites: BTreeSet<_> = algorithms.into_iter().map(|(_, failed_websites)| failed_websites.into_iter()).flatten().collect();
        let failed_websites: Vec<_> = failed_websites.into_iter().collect();
        writeln!(
            &mut msg,
            "Some algorithms are incorrect. The failing websites are {}. See {} for details.",
            failed_websites.join(", "),
            equality_failures_rel.display(),
        ).unwrap();
    }
    if should_panic {
        panic!("{}", msg);
    }
    Ok(())
}

#[test]
#[cfg_attr(any(feature = "quick_test", feature = "rapid_test"), ignore)]
fn all_algorithms_correct_full() -> Result<()> {
    all_algorithms_correct_inner(Speed::Slow)
}

#[test]
#[cfg_attr(not(feature = "quick_test"), ignore)]
fn all_algorithms_correct_quick() -> Result<()> {
    all_algorithms_correct_inner(Speed::Quick)
}

#[test]
#[cfg_attr(not(feature = "rapid_test"), ignore)]
fn all_algorithms_correct_rapid() -> Result<()> {
    all_algorithms_correct_inner(Speed::Rapid)
}

fn statistics_dont_change_inner(speed: Speed) -> Result<()> {
    let website_paths = if let Speed::Rapid = speed {
        website_paths_for_tests_inner(&websites_path(), RAPID_FILTER)
    } else {
        website_paths_for_tests()
    }?;
    let quick = speed != Speed::Slow;
    let _: Vec<_> = website_paths
        .into_par_iter()
        .map(|path| {
            let Some(website) = get_document_and_selectors(&path?)? else { return Ok(()); };
            let algorithms;
            let naive_selectors = website.get_matcher(mach_6::Optimizations::from_none()).get_selectors();
            let naive_result;
            if quick {
                // we won't test mach_7 in case of quick_test, because that will require a naive DocumentMatches which can currently only be gotten by running the slow match_selectors function
                algorithms = ALGORITHMS.into_iter().filter(|alg| !matches!(alg, Algorithm::Mach7)).collect();
                naive_result = None;
            } else {
                algorithms = ALGORITHMS.to_vec();
                naive_result = Some(
                    match_selectors(&website.document(), &naive_selectors)
                );
            };
            for algorithm in algorithms {
                let (_, _, mut stats1) = mach_6::do_website(&website, algorithm, naive_result.as_ref());
                let (_, _, mut stats2) = mach_6::do_website(&website, algorithm, naive_result.as_ref());
                // Ignore timing info, which we expect to change between runs.
                stats1.times = TimingStats::default();
                stats2.times = TimingStats::default();
                assert_eq!(stats1, stats2);
            }
            Ok(())
        })
        .collect::<Result<_>>()?;
    Ok(())
}

#[test]
#[cfg_attr(any(feature = "quick_test", feature = "rapid_test"), ignore)]
fn statistics_dont_change_full() -> Result<()> {
    statistics_dont_change_inner(Speed::Slow)
}

#[test]
#[cfg_attr(not(feature = "quick_test"), ignore)]
fn statistics_dont_change_quick() -> Result<()> {
    statistics_dont_change_inner(Speed::Quick)
}

#[test]
#[cfg_attr(not(feature = "rapid_test"), ignore)]
fn statistics_dont_change_rapid() -> Result<()> {
    statistics_dont_change_inner(Speed::Rapid)
}

#[cfg(test)]
mod tests {
    use mach_6::result::{Error, ErrorKind};

    use super::website_paths_for_tests_inner;

    #[test]
    fn website_filter_selects_multiple_directories_in_order() {
        let websites = tempfile::tempdir().unwrap();
        for name in ["first", "second"] {
            std::fs::create_dir(websites.path().join(name)).unwrap();
        }

        let paths = website_paths_for_tests_inner(websites.path(), " first, second ").unwrap();
        assert_eq!(paths.len(), 2);
        assert_eq!(paths[0].as_ref().unwrap(), &websites.path().join("first"));
        assert_eq!(paths[1].as_ref().unwrap(), &websites.path().join("second"));
    }

    #[test]
    fn website_filter_rejects_missing_names() {
        let websites = tempfile::tempdir().unwrap();
        std::fs::create_dir(websites.path().join("first")).unwrap();
        assert!(
            website_paths_for_tests_inner(websites.path(), "missing")
                .unwrap()
                .into_iter()
                .any(|path| path.is_err()),
            "filter 'missing' should be rejected"
        );
    }

    #[test]
    fn website_filter_deduplicates_names() {
        let websites = tempfile::tempdir().unwrap();
        std::fs::create_dir(websites.path().join("first")).unwrap();
        let paths = website_paths_for_tests_inner(websites.path(), "first,first").unwrap();
        assert_eq!(paths.len(), 1);
        assert_eq!(paths[0].as_ref().unwrap(), &websites.path().join("first"))
    }

    #[test]
    fn empty_website_paths_is_error() {
        let websites = tempfile::tempdir().unwrap();
        let paths = website_paths_for_tests_inner(websites.path(), "");
        assert!(
            matches!(
                paths, 
                Err(
                    Error {
                        error: ErrorKind::Other(msg),
                        ..
                    }
                ) if msg == "No websites to test."
            )
        );
    }
}

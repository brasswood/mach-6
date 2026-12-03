# AGENTS.md

## Project Summary
This is a project for trying to improve CSS selector matching times.

The primary entry points are `src/lib.rs:match_selectors*`. These functions take an `Html` tree and a list of `Selector`s, and produce a data structure that records, for each element, which selectors match it. (Currently, the list of `Selector`s is passed to `match_selectors_with_style_sharing*` inside of a `MatchingContext`.)

Tests are in `tests/`. `tests/websites_suite.rs` compares the matching results of each selector matching algorithm on the corpus of websites in `websites/`. It is the primary correctness test for our algorithms/optimizations. The naive `match_selectors` algorithm is the reference.

`benches/all_websites/` contains the benchmarking code for this project. `main.rs` measures the algorithms on the website corpus in `websites/`. `json.rs` defines the schema for the JSON report it produces. `ui/` contains the code for the webpage that visualizes the JSON report. Data in the UI should be backed by the JSON.

`scratch/` is the place for temporary artifacts. One-off reports, Samply profiles, and things like that go in there.

## Priorities
Correctness is top priority. Run `make rapid-test` while iterating changes; this runs the test suite for four major websites, on builds both with and without detailed statistics. For the full website corpus, run `make test` in the `mach-6` superproject with the environment variable `MACH6_WEBSITE_FILTER` unset. This takes 20-40 minutes, though, so prefer to just let the full suite run in GitHub Actions on push.

Performance of the matcher is a close second. Write as performant code as possible in the matcher.

Simple, understandable code is the third priority, but do not sacrifice major performance just to achieve this.

## Benchmarking

### Middle-level Benchmarking

The binary used in `cargo bench` is designed to provide a "middle-level" report of where time is spent in the program. It times the main stages of selector matching and our optimizations (e.g. querying bloom filter, selector indexing) and generates a report. This is the primary report we use to evaluate our techniques.

The nightly server is the preferred server to run the middle-level suite. To use it, read the `nightlies` skill. Starting a nightly for this project runs the benchmark suite. If the nightly server is down or not working, fall back to running `cargo bench` locally.

Use the `nightlies` skill when you need to retrieve reports from the nightly server.

### Low-level Benchmarking

Sometimes, you may want to measure something finer-grained than what the middle-level report provides. For example, you may want to know how time is being spent within one stage.

One option is to run Samply locally; load the `sample-based-profiling` skill before doing this. Another could be to isolate one function/code block and create a binary which times it (i.e. the typical microbenchmarking workflow). You can try other methods that you think are reasonable.

Save Samply profiles with the filename `samply-NAME-COMMIT.json.gz` where `NAME` is a concise, descriptive name you choose and `COMMIT` is the short hash of the mach-6 superproject commit used to get the profile.
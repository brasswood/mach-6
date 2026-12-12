"""Print one ablation line per website from an all_websites report.json.

Columns match the BASELINE_ONLY benchmark output: the baseline's mean
stylist, total matching, bloom filter, slow matching, fast rejecting, and
selector map query cycles, then its work counts.
"""
import json
import statistics
import sys

TIMES = ["building_stylist", "total_matching", "updating_bloom_filter",
         "slow_matching", "fast_rejecting", "querying_selector_map"]
COUNTS = ["num_elements", "selector_map_hits", "fast_rejects", "slow_rejects", "slow_accepts"]

for website in json.load(open(sys.argv[1]))["websites"]:
    samples = website["samples"]["baseline"]
    counts = website["summary"]["baseline"]["counts"]
    times = [round(statistics.mean(samples[f"{t}_cycles"])) for t in TIMES]
    print("\t".join([website["website"], *map(str, times), *(str(counts[c]) for c in COUNTS)]))

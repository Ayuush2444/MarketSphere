import json
from pathlib import Path
from statistics import median
from time import perf_counter

from main import Candidate, Recommendations, recommendations

candidates = [Candidate(id=str(index), category="Home", popularity=index) for index in range(1000)]
payload = Recommendations(candidates=candidates, limit=12)
times = []
for _ in range(100):
    start = perf_counter()
    recommendations(payload)
    times.append((perf_counter() - start) * 1000)
result = {"candidates": len(candidates), "runs": len(times), "median_ms": median(times),
          "p95_ms": sorted(times)[94], "scope": "In-process ranking, excludes HTTP and database"}
directory = Path(__file__).resolve().parents[2] / "evidence" / "benchmarks"
directory.mkdir(parents=True, exist_ok=True)
(directory / "recommendations.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps(result))

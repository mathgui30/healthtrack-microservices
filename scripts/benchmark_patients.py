import asyncio
import json
import statistics
import time
import aiohttp

URL = 'http://localhost:3001/patients'
TOTAL_REQUESTS = 1000
CONCURRENCY = 20


def percentile(values, p):
    values = sorted(values)
    k = (len(values) - 1) * p / 100
    f = int(k)
    c = min(f + 1, len(values) - 1)
    if f == c:
        return values[f]
    return values[f] + (values[c] - values[f]) * (k - f)


async def run_benchmark():
    semaphore = asyncio.Semaphore(CONCURRENCY)

    async def hit(session, _):
        async with semaphore:
            started = time.perf_counter()
            async with session.get(URL) as response:
                await response.read()
            return (time.perf_counter() - started) * 1000

    timeout = aiohttp.ClientTimeout(total=10)
    async with aiohttp.ClientSession(timeout=timeout) as session:
        tasks = [asyncio.create_task(hit(session, i)) for i in range(TOTAL_REQUESTS)]
        return await asyncio.gather(*tasks)


if __name__ == '__main__':
    started = time.time()
    latencies = asyncio.run(run_benchmark())
    elapsed = time.time() - started

    result = {
        'endpoint': URL,
        'totalRequests': TOTAL_REQUESTS,
        'concurrency': CONCURRENCY,
        'elapsedSeconds': round(elapsed, 4),
        'throughputRps': round(TOTAL_REQUESTS / elapsed, 2),
        'p50Ms': round(percentile(latencies, 50), 2),
        'p95Ms': round(percentile(latencies, 95), 2),
        'p99Ms': round(percentile(latencies, 99), 2),
        'meanMs': round(statistics.mean(latencies), 2),
        'minMs': round(min(latencies), 2),
        'maxMs': round(max(latencies), 2)
    }

    print(json.dumps(result, indent=2))

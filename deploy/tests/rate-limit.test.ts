import { checkRateLimit, rateLimitBucketCount } from '../src/lib/rate-limit'
import { runRateLimitSuite } from '../../tests/rate-limit-suite'

runRateLimitSuite([
  { name: 'deploy', check: checkRateLimit, bucketCount: rateLimitBucketCount },
]).catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})

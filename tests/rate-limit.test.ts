import { checkRateLimit, rateLimitBucketCount } from '../src/lib/rate-limit'
import { runRateLimitSuite } from './rate-limit-suite'

runRateLimitSuite([
  { name: 'root', check: checkRateLimit, bucketCount: rateLimitBucketCount },
]).catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})

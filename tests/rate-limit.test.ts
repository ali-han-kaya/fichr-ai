import { checkRateLimit as checkRoot, rateLimitBucketCount as rootBucketCount } from '../src/lib/rate-limit'
import { checkRateLimit as checkDeploy, rateLimitBucketCount as deployBucketCount } from '../deploy/src/lib/rate-limit'
import { runRateLimitSuite } from './rate-limit-suite'

runRateLimitSuite([
  { name: 'root', check: checkRoot, bucketCount: rootBucketCount },
  { name: 'deploy', check: checkDeploy, bucketCount: deployBucketCount },
]).catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})

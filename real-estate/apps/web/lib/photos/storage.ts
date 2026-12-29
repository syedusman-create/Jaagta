import 'server-only'

import { DeleteObjectsCommand, GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

// BUCKET_NAME and BUCKET_REGION come from Amplify's S3 integration, and access from
// the deployment's own role. BUCKET_ENDPOINT is only for a stand-in on your computer.
const Bucket = process.env.BUCKET_NAME
const endpoint = process.env.BUCKET_ENDPOINT
let client: S3Client | undefined
const s3 = () => (client ??= new S3Client({ region: process.env.BUCKET_REGION, ...(endpoint ? { endpoint, forcePathStyle: true } : {}) }))

export const hasPhotoStorage = Boolean(Bucket)

const keys = (id: string) => ({ large: `homes/${id}.jpg`, small: `homes/${id}-small.jpg` })

export async function savePhoto(id: string, photo: { large: Uint8Array; small: Uint8Array }) {
  const key = keys(id)
  await Promise.all(
    (['large', 'small'] as const).map((size) =>
      s3().send(new PutObjectCommand({ Bucket, Key: key[size], Body: photo[size], ContentType: 'image/jpeg' })),
    ),
  )
}

export async function deletePhoto(id: string) {
  const key = keys(id)
  const { Errors } = await s3().send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: [{ Key: key.large }, { Key: key.small }], Quiet: true } }))
  // S3 reports a file it could not delete here, without failing the request
  if (Errors?.length) throw new Error(Errors[0]!.Message)
}

/** The picture, or null when there is none. */
export async function readPhoto(file: string) {
  try {
    const { Body } = await s3().send(new GetObjectCommand({ Bucket, Key: `homes/${file}` }))
    return Body ? await Body.transformToByteArray() : null
  } catch (error) {
    if (error instanceof NoSuchKey) return null
    throw error
  }
}

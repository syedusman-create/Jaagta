// Makes the keys for alerts, once for each deployment. Prints them, so keep the output out of chats and the repo.
import { createECDH, createHash } from 'node:crypto'

const pair = createECDH('prime256v1')
const publicKey = pair.generateKeys('base64url')
const privateKey = pair.getPrivateKey().toString('hex').padStart(64, '0')
const encoded = Buffer.from(privateKey, 'hex').toString('base64url')
const key = createHash('sha256').update(`alerts:${encoded}`).digest('hex')

console.log(`ALERT_PUBLIC_KEY=${publicKey}`)
console.log(`ALERT_PRIVATE_KEY=${encoded}`)
console.log(`-- Run with admin access to the database:`)
console.log(`insert into private.alert_key (sha256) values ('${createHash('sha256').update(key).digest('hex')}') on conflict (only_one) do update set sha256 = excluded.sha256;`)

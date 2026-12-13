/**
 * File uploads — same API the app used on Whacka, now on Supabase Storage.
 *   const { url } = await storage.upload(file, file.name)
 * Files go to the public `app-files` bucket under uploads/<user or visitor>/.
 */
import { supabase, FILES_BUCKET } from './supabase'
import { auth } from './auth'
import { randomUuid } from './_uuid'

const MAX_MB = Number(import.meta.env.VITE_UPLOAD_MAX_MB) || 25

function safeName(name) {
  const base = String(name || 'file.bin').split(/[\\/]/).pop()
  return base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(-80) || 'file.bin'
}

export function publicUrl(path, bucket = FILES_BUCKET) {
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

export async function uploadToPath(path, blob, contentType) {
  const { error } = await supabase.storage.from(FILES_BUCKET).upload(path, blob, {
    contentType: contentType || blob.type || 'application/octet-stream',
    upsert: false,
  })
  if (error) {
    const err = new Error(error.message || 'Upload failed')
    err.status = Number(error.statusCode) || 400
    err.code = err.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'UPLOAD_FAILED'
    throw err
  }
  return publicUrl(path)
}

export const storage = {
  async upload(blob, filename = 'file.bin', options = {}) {
    if (filename && typeof filename === 'object') {
      options = filename
      filename = (blob && blob.name) || 'file.bin'
    }
    if (!blob) throw new Error('storage.upload: no file')
    if (blob.size > MAX_MB * 1024 * 1024) {
      const err = new Error(`That file is larger than ${MAX_MB} MB`)
      err.status = 413
      err.code = 'PAYLOAD_TOO_LARGE'
      throw err
    }
    const who = auth.getCurrentUser()?.id || 'visitor'
    const name = safeName(filename)
    const path = `uploads/${who}/${randomUuid()}-${name}`
    const url = await uploadToPath(path, blob)
    return {
      url,
      bucket: FILES_BUCKET,
      path,
      filename: name,
      contentType: blob.type || 'application/octet-stream',
      sizeBytes: blob.size,
    }
  },

  /** Store a copy of a file that is on the web (fetched by the browser). */
  async fromUrl(source, options = {}) {
    const url = typeof source === 'string' ? source : source && source.url
    const res = await fetch(url)
    if (!res.ok) {
      const err = new Error(`Could not fetch the file (${res.status})`)
      err.status = res.status
      throw err
    }
    const blob = await res.blob()
    const name = options.filename || url.split('?')[0].split('/').pop() || 'file.bin'
    return storage.upload(blob, name, options)
  },
}

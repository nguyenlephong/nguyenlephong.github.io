import { promises as fs } from 'node:fs'
import path from 'node:path'

function isRunning(pid) {
  try {
    return process.kill(pid, 0)
  } catch (error) {
    return error.code === 'EPERM'
  }
}

/** Runs one build at a time per output folder. A lock left by a process that died is replaced. */
export async function withBuildLock(outDir, task) {
  const lock = path.join(path.dirname(outDir), `.${path.basename(outDir)}.build.lock`)
  const acquire = () => fs.writeFile(lock, String(process.pid), { flag: 'wx' })

  try {
    await acquire()
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const owner = Number(await fs.readFile(lock, 'utf8'))
    // An empty or broken file counts as held: another build may be writing it right now.
    if (!owner || isRunning(owner)) {
      throw new Error(`[build] another build is running (pid ${owner || 'unknown'}); if not, delete ${lock}`)
    }
    await fs.rm(lock)
    await acquire()
  }

  try {
    return await task()
  } finally {
    await fs.rm(lock, { force: true })
  }
}

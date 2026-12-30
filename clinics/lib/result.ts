export type Result = { ok: boolean; message: string }
export const start: Result = { ok: false, message: '' }

type Failure = { code?: string; message: string }

/** P0001 is a message written for the person, in the database functions. */
export const explain = (error: Failure) => {
  if (error.code === 'P0001') return error.message
  if (error.code === '23505') return 'That is already in use.'
  if (error.code === '23514' || error.code === '22P02' || error.code === '22003') return 'Something you entered can’t be saved. Check the lengths and numbers.'
  if (error.code === '42501') return 'You don’t have permission to do this.'
  console.error(error)
  return 'That did not work. Please try again in a moment.'
}

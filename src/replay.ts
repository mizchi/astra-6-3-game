import { advance, newRun, type Course, type Controls } from './game.ts'

// An input changes only on a simulation tick. One integer stores the tick
// and five bits for left, right, jump, flip and boost.
export type Best = { score: number; inputs: number[] }

const idle: Controls = { steer: 0, jump: false, flip: false, boost: false }
function pack(input: Controls) {
  return (
    (input.steer < 0 ? 1 : input.steer > 0 ? 2 : 0) |
    (+input.jump << 2) |
    (+input.flip << 3) |
    (+input.boost << 4)
  )
}
function unpack(bits: number): Controls {
  return {
    steer: (bits & 2 ? 1 : 0) - (bits & 1),
    jump: !!(bits & 4),
    flip: !!(bits & 8),
    boost: !!(bits & 16),
  }
}
export function readRecord(value: string | null): Best | null {
  if (!value) return null
  try {
    const record = JSON.parse(value) as Best
    if (!Number.isSafeInteger(record.score) || record.score < 0 || !Array.isArray(record.inputs))
      return null
    if (
      record.inputs.length > 60000 ||
      record.inputs.some((v, i, a) => !Number.isSafeInteger(v) || v < 0 || (i > 0 && v <= a[i - 1]))
    )
      return null
    return record
  } catch {
    return null
  }
}

export function replay(course: Course, previous: Best | null) {
  const ghost = previous ? newRun(course) : null
  const inputs: number[] = []
  let tick = 0,
    last = 0,
    ptr = 0,
    control = idle
  return {
    ghost,
    inputs,
    step(current: Controls) {
      const bits = pack(current)
      if (bits !== last) {
        inputs.push(tick * 32 + bits)
        last = bits
      }
      if (ghost && previous && !ghost.finished) {
        const value = previous.inputs[ptr]
        if (Math.floor(value / 32) === tick) {
          control = unpack(value)
          ptr++
        }
        advance(ghost, control, () => {})
      }
      tick++
    },
  }
}

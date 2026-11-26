// Race-safe counters (used for Order Numbers: PS-10001, PS-10002, ...).
//
// MongoDB has no auto-increment, so we keep one tiny document per counter: { _id: 'order', seq: 7 }.
// `$inc` with `upsert` is ONE atomic operation: even if 50 customers check out in the same
// millisecond, each gets a different number. (Reading the last order and adding 1 would NOT be safe:
// two requests could read the same value.)
//
// A number is used up even if the order then fails to save, so there can be small gaps.
// That's normal (shops and banks do the same) and harmless.
import { Schema, model } from 'mongoose';

const counterSchema = new Schema(
  {
    _id: { type: String, required: true }, // counter name, e.g. 'order'
    seq: { type: Number, required: true, default: 0 },
  },
  { versionKey: false },
);

export const Counter = model('Counter', counterSchema);

// Returns the next value: 1, 2, 3, ...
export const nextSequence = async (name) => {
  const counter = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return counter.seq;
};

import { Schema, model, Types } from 'mongoose';

interface IToken {
  userId: Types.ObjectId;
  token: string;
  /** Groups a refresh token with its rotated descendants (token family). */
  familyId?: string;
  /** Set atomically when the token is rotated; enables replay detection. */
  usedAt?: Date;
}

const tokenSchema = new Schema<IToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      required: [true, 'User ID is required'],
    },
    token: {
      type: String,
      required: [true, 'Token is required'],
      unique: [true, 'Token must be unique'],
    },
    familyId: {
      type: String,
      index: true,
      default: undefined,
    },
    usedAt: {
      type: Date,
      default: undefined,
    },
  },
  { timestamps: true },
);

// Consumed tokens only need to be retained long enough to detect replay.
tokenSchema.index({ usedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export default model<IToken>('Token', tokenSchema);

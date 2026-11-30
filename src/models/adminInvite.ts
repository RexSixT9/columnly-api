import { Schema, model } from 'mongoose';

export interface IAdminInvite {
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const adminInviteSchema = new Schema<IAdminInvite>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },
    usedAt: {
      type: Date,
      default: undefined,
    },
  },
  { timestamps: true },
);

adminInviteSchema.index({ email: 1, expiresAt: 1 });

export default model<IAdminInvite>('AdminInvite', adminInviteSchema);

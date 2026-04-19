import mongoose, { Schema, Document } from 'mongoose';
import { IOrganization } from '@/types';

export interface IOrganizationDocument extends Omit<IOrganization, '_id' | 'createdAt'>, Document {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
}

const OrganizationSchema = new Schema<IOrganizationDocument>(
  {
    name: { type: String, required: true },
    billingEmail: { type: String, required: true, unique: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Organization = mongoose.models.Organization || mongoose.model<IOrganizationDocument>('Organization', OrganizationSchema);

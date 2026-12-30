import type { Status } from "../status.entity.js";

export type UpdateStatus = Omit<Status, "id" | "createdAt" | "updatedAt" | "slug" | "createdByUserId" | "updatedByUserId">;

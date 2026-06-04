import { SetMetadata } from '@nestjs/common';
import { Role } from '@generated/prisma/client';

export const ROLES_KEY = 'roles';
export const UserRole = Role;

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

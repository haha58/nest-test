import { ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Role } from '@generated/prisma/client';
import type { PrismaService } from '@app-prisma/prisma.service';
import { UserService } from './user.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
}));

type UserSelect = Record<string, true>;

type PublicUser = {
  id: number;
  username: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type CreateUserArgs = {
  data: {
    username: string;
    email: string;
    password: string;
    role?: Role;
    isActive?: boolean;
  };
  select: UserSelect;
};

type FindManyUsersArgs = {
  where: {
    deletedAt: null;
    username?: {
      contains: string;
      mode: 'insensitive';
    };
  };
  select: UserSelect;
  skip: number;
  take: number;
  orderBy: {
    id: 'desc';
  };
};

type FindUniqueUserArgs = {
  where: Record<string, unknown>;
  select?: Record<string, true>;
};

type UpdateUserArgs = {
  where: {
    id: number;
  };
  data: {
    username?: string;
    email?: string;
    password?: string;
    role?: Role;
    isActive?: boolean;
    deletedAt?: Date;
  };
  select: UserSelect;
};

type PrismaMock = {
  user: {
    create: jest.MockedFunction<(args: CreateUserArgs) => Promise<PublicUser>>;
    findMany: jest.MockedFunction<
      (args: FindManyUsersArgs) => Promise<PublicUser[]>
    >;
    findUnique: jest.MockedFunction<
      (args: FindUniqueUserArgs) => Promise<unknown>
    >;
    update: jest.MockedFunction<(args: UpdateUserArgs) => Promise<PublicUser>>;
    count: jest.MockedFunction<
      (args: { where: FindManyUsersArgs['where'] }) => Promise<number>
    >;
  };
};

describe('UserService', () => {
  let service: UserService;
  let prisma: PrismaMock;

  const hashMock = bcrypt.hash as jest.MockedFunction<
    (password: string, saltRounds: number) => Promise<string>
  >;

  const now = new Date('2026-06-02T10:00:00.000Z');
  const user: PublicUser = {
    id: 1,
    username: 'alice',
    email: 'alice@example.com',
    role: Role.USER,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    hashMock.mockResolvedValue('hashed-password');

    prisma = {
      user: {
        create: jest.fn() as PrismaMock['user']['create'],
        findMany: jest.fn() as PrismaMock['user']['findMany'],
        findUnique: jest.fn() as PrismaMock['user']['findUnique'],
        update: jest.fn() as PrismaMock['user']['update'],
        count: jest.fn() as PrismaMock['user']['count'],
      },
    };

    service = new UserService(prisma as unknown as PrismaService);
  });

  describe('create 方法', () => {
    it('正常创建，返回值不包含 password', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(user);

      const result = await service.create({
        username: 'alice',
        email: 'alice@example.com',
        password: 'password123',
        role: Role.USER,
      });

      const createArgs = prisma.user.create.mock.calls[0]?.[0];

      expect(hashMock).toHaveBeenCalledWith('password123', 10);
      expect(createArgs?.data.password).toBe('hashed-password');
      expect(createArgs?.select).not.toHaveProperty('password');
      expect(result).toEqual(user);
      expect(result).not.toHaveProperty('password');
    });

    it('email 已存在时抛出 ConflictException', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({
        username: 'bob',
        email: 'alice@example.com',
      });

      await expect(
        service.create({
          username: 'alice',
          email: 'alice@example.com',
          password: 'password123',
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll 方法', () => {
    it('正常返回分页数据', async () => {
      prisma.user.findMany.mockResolvedValue([user]);
      prisma.user.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 2, pageSize: 5 });
      const findManyArgs = prisma.user.findMany.mock.calls[0]?.[0];

      expect(findManyArgs).toEqual({
        where: {
          deletedAt: null,
        },
        select: expect.any(Object) as UserSelect,
        skip: 5,
        take: 5,
        orderBy: {
          id: 'desc',
        },
      });
      expect(findManyArgs?.select).not.toHaveProperty('password');
      expect(result).toEqual({
        items: [user],
        total: 1,
        page: 2,
        pageSize: 5,
      });
    });

    it('传入 username 搜索条件时正确过滤', async () => {
      prisma.user.findMany.mockResolvedValue([user]);
      prisma.user.count.mockResolvedValue(1);

      await service.findAll({ username: 'ali' });

      expect(prisma.user.findMany.mock.calls[0]?.[0].where).toEqual({
        deletedAt: null,
        username: {
          contains: 'ali',
          mode: 'insensitive',
        },
      });
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: {
          deletedAt: null,
          username: {
            contains: 'ali',
            mode: 'insensitive',
          },
        },
      });
    });

    it('查询失败时抛出异常', async () => {
      prisma.user.findMany.mockRejectedValue(new Error('database error'));
      prisma.user.count.mockResolvedValue(0);

      await expect(service.findAll({})).rejects.toThrow(
        'Failed to fetch users',
      );
    });
  });

  describe('findOne 方法', () => {
    it('正常返回用户', async () => {
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.findOne(1);

      expect(prisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 1,
            deletedAt: null,
          },
        }),
      );
      expect(result).toEqual(user);
    });

    it('用户不存在时抛出 NotFoundException', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update 方法', () => {
    it('正常更新', async () => {
      const updatedUser = { ...user, isActive: false };
      prisma.user.findUnique.mockResolvedValue({ id: 1 });
      prisma.user.update.mockResolvedValue(updatedUser);

      const result = await service.update(1, { isActive: false });
      const updateArgs = prisma.user.update.mock.calls[0]?.[0];

      expect(updateArgs?.where).toEqual({ id: 1 });
      expect(updateArgs?.data).toEqual({ isActive: false });
      expect(updateArgs?.select).not.toHaveProperty('password');
      expect(result).toEqual(updatedUser);
    });

    it('用户不存在时抛出 NotFoundException', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.update(999, { isActive: false }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('remove 方法', () => {
    it('执行软删除，调用 update 而不是 delete', async () => {
      const deletedUser = { ...user, deletedAt: now };
      prisma.user.findUnique.mockResolvedValue({ id: 1, deletedAt: null });
      prisma.user.update.mockResolvedValue(deletedUser);

      const result = await service.remove(1);
      const updateArgs = prisma.user.update.mock.calls[0]?.[0];

      expect(updateArgs?.where).toEqual({ id: 1 });
      expect(updateArgs?.data.deletedAt).toBeInstanceOf(Date);
      expect(updateArgs?.select).not.toHaveProperty('password');
      expect(result).toEqual(deletedUser);
    });

    it('用户不存在时抛出 NotFoundException', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});

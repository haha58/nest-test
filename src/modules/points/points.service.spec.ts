import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PointChangeType, PointSourceType } from '@generated/prisma/client';
import type { PrismaService } from '@app-prisma/prisma.service';
import { AddPointsDto } from './dto/add-points.dto';
import { DeductPointsDto } from './dto/deduct-points.dto';
import { FindPointRecordsDto } from './dto/find-point-records.dto';
import { PointsService } from './points.service';

type UserUpdateArgs = {
  where: {
    id: number;
  };
  data: {
    pointsBalance: {
      increment?: number;
      decrement?: number;
    };
  };
  select: {
    pointsBalance: true;
  };
};

type UserUpdateManyArgs = {
  where: {
    id: number;
    deletedAt: null;
    pointsBalance: {
      gte: number;
    };
  };
  data: {
    pointsBalance: {
      decrement: number;
    };
  };
};

type PointsRecordCreateArgs = {
  data: {
    userId: number;
    type: PointChangeType;
    sourceType: PointSourceType;
    sourceId?: string;
    requestId?: string;
    points: number;
    balanceAfter: number;
    remark?: string;
  };
  select: Record<string, true>;
};

type PointsRecordFindManyArgs = {
  where: {
    userId: number;
    sourceType?: PointSourceType;
  };
  select: Record<string, true>;
  skip: number;
  take: number;
  orderBy: {
    createdAt: 'desc';
  };
};

type PointRecord = {
  id: number;
  userId: number;
  type: PointChangeType;
  sourceType: PointSourceType;
  sourceId: string | null;
  requestId: string | null;
  points: number;
  balanceAfter: number;
  remark: string | null;
  createdAt: Date;
};

type PrismaMock = {
  $transaction: jest.MockedFunction<
    (callback: (tx: PrismaMock) => Promise<unknown>) => Promise<unknown>
  >;
  user: {
    findUnique: jest.MockedFunction<(args?: unknown) => Promise<unknown>>;
    update: jest.MockedFunction<
      (args: UserUpdateArgs) => Promise<{ pointsBalance: number }>
    >;
    updateMany: jest.MockedFunction<
      (args: UserUpdateManyArgs) => Promise<{ count: number }>
    >;
  };
  pointsRecord: {
    create: jest.MockedFunction<
      (args: PointsRecordCreateArgs) => Promise<PointRecord>
    >;
    findMany: jest.MockedFunction<
      (args: PointsRecordFindManyArgs) => Promise<PointRecord[]>
    >;
    count: jest.MockedFunction<
      (args: { where: PointsRecordFindManyArgs['where'] }) => Promise<number>
    >;
  };
};

describe('PointsService', () => {
  let service: PointsService;
  let prisma: PrismaMock;

  const now = new Date('2026-06-02T10:00:00.000Z');
  const pointRecord: PointRecord = {
    id: 1,
    userId: 1,
    type: PointChangeType.EARN,
    sourceType: PointSourceType.MANUAL,
    sourceId: 'manual-001',
    requestId: 'req-add-001',
    points: 100,
    balanceAfter: 600,
    remark: '管理员手动发放积分',
    createdAt: now,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    prisma = {
      $transaction: jest.fn((callback: (tx: PrismaMock) => Promise<unknown>) =>
        callback(prisma),
      ),
      user: {
        findUnique: jest.fn() as PrismaMock['user']['findUnique'],
        update: jest.fn() as PrismaMock['user']['update'],
        updateMany: jest.fn() as PrismaMock['user']['updateMany'],
      },
      pointsRecord: {
        create: jest.fn() as PrismaMock['pointsRecord']['create'],
        findMany: jest.fn() as PrismaMock['pointsRecord']['findMany'],
        count: jest.fn() as PrismaMock['pointsRecord']['count'],
      },
    };

    service = new PointsService(prisma as unknown as PrismaService);
  });

  it('addPoints：正常发放，余额正确更新', async () => {
    const dto: AddPointsDto = {
      userId: 1,
      points: 100,
      sourceType: PointSourceType.MANUAL,
      sourceId: 'manual-001',
      requestId: 'req-add-001',
      remark: '管理员手动发放积分',
    };

    prisma.user.findUnique.mockResolvedValue({ id: 1 });
    prisma.user.update.mockResolvedValue({ pointsBalance: 600 });
    prisma.pointsRecord.create.mockResolvedValue(pointRecord);

    const result = await service.addPoints(dto);
    const updateArgs = prisma.user.update.mock.calls[0]?.[0];
    const createArgs = prisma.pointsRecord.create.mock.calls[0]?.[0];

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(updateArgs?.data.pointsBalance.increment).toBe(100);
    expect(createArgs?.data).toEqual({
      userId: 1,
      type: PointChangeType.EARN,
      sourceType: PointSourceType.MANUAL,
      sourceId: 'manual-001',
      requestId: 'req-add-001',
      points: 100,
      balanceAfter: 600,
      remark: '管理员手动发放积分',
    });
    expect(result).toEqual({
      userId: 1,
      points: 100,
      balanceAfter: 600,
      record: pointRecord,
    });
  });

  it('addPoints：用户不存在时抛出 NotFoundException', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.addPoints({
        userId: 404,
        points: 100,
        sourceType: PointSourceType.MANUAL,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.pointsRecord.create).not.toHaveBeenCalled();
  });

  it('deductPoints：正常扣减，余额正确更新', async () => {
    const deductRecord: PointRecord = {
      ...pointRecord,
      type: PointChangeType.DEDUCT,
      sourceType: PointSourceType.REDEEM,
      points: 200,
      balanceAfter: 800,
    };
    const dto: DeductPointsDto = {
      userId: 1,
      points: 200,
      sourceId: 'coupon-001',
      requestId: 'req-deduct-001',
      remark: '兑换优惠券扣减积分',
    };

    prisma.user.findUnique
      .mockResolvedValueOnce({ id: 1, pointsBalance: 1000 })
      .mockResolvedValueOnce({ pointsBalance: 800 });
    prisma.user.updateMany.mockResolvedValue({ count: 1 });
    prisma.pointsRecord.create.mockResolvedValue(deductRecord);

    const result = await service.deductPoints(dto);
    const updateManyArgs = prisma.user.updateMany.mock.calls[0]?.[0];
    const createArgs = prisma.pointsRecord.create.mock.calls[0]?.[0];

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(updateManyArgs?.where.pointsBalance.gte).toBe(200);
    expect(updateManyArgs?.data.pointsBalance.decrement).toBe(200);
    expect(createArgs?.data).toEqual({
      userId: 1,
      type: PointChangeType.DEDUCT,
      sourceType: PointSourceType.REDEEM,
      sourceId: 'coupon-001',
      requestId: 'req-deduct-001',
      points: 200,
      balanceAfter: 800,
      remark: '兑换优惠券扣减积分',
    });
    expect(result).toEqual({
      userId: 1,
      points: 200,
      balanceAfter: 800,
      record: deductRecord,
    });
  });

  it('deductPoints：余额不足时抛出 BadRequestException', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, pointsBalance: 100 });

    await expect(
      service.deductPoints({
        userId: 1,
        points: 200,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.user.updateMany).not.toHaveBeenCalled();
    expect(prisma.pointsRecord.create).not.toHaveBeenCalled();
  });

  it('getBalance：正常返回余额', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, pointsBalance: 1200 });

    const result = await service.getBalance(1);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: {
        id: 1,
        deletedAt: null,
      },
      select: {
        id: true,
        pointsBalance: true,
      },
    });
    expect(result).toEqual({
      userId: 1,
      balance: 1200,
    });
  });

  it('getHistory：正常返回分页历史记录', async () => {
    const query: FindPointRecordsDto = {
      userId: 1,
      page: 2,
      pageSize: 5,
      sourceType: PointSourceType.MANUAL,
    };

    prisma.user.findUnique.mockResolvedValue({ id: 1 });
    prisma.pointsRecord.findMany.mockResolvedValue([pointRecord]);
    prisma.pointsRecord.count.mockResolvedValue(1);

    const result = await service.getHistory(query);
    const findManyArgs = prisma.pointsRecord.findMany.mock.calls[0]?.[0];

    expect(findManyArgs).toEqual({
      where: {
        userId: 1,
        sourceType: PointSourceType.MANUAL,
      },
      select: expect.any(Object) as Record<string, true>,
      skip: 5,
      take: 5,
      orderBy: {
        createdAt: 'desc',
      },
    });
    expect(result).toEqual({
      items: [pointRecord],
      total: 1,
      page: 2,
      pageSize: 5,
    });
  });
});

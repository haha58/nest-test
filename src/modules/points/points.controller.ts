import {
  Body,
  Controller,
  Get,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { ResponseDto } from '@common/dto/response.dto';
import { Roles, UserRole } from '@common/decorators/roles.decorator';
import { RolesGuard } from '@common/guards/roles.guard';
import { responseSchema } from '@common/utils/swagger-response.util';
import { AddPointsDto } from './dto/add-points.dto';
import { DeductPointsDto } from './dto/deduct-points.dto';
import { EarnOrderPointsDto } from './dto/earn-order-points.dto';
import { FindPointRecordsDto } from './dto/find-point-records.dto';
import { PointsService } from './points.service';

const pointRecordSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 1 },
    userId: { type: 'integer', example: 1 },
    type: { type: 'string', example: 'EARN' },
    sourceType: { type: 'string', example: 'ORDER' },
    sourceId: { type: 'string', nullable: true, example: '10001' },
    requestId: {
      type: 'string',
      nullable: true,
      example: 'req-points-add-001',
    },
    points: { type: 'integer', example: 999 },
    balanceAfter: { type: 'integer', example: 1999 },
    remark: { type: 'string', nullable: true, example: '订单创建成功奖励积分' },
    createdAt: {
      type: 'string',
      format: 'date-time',
      example: '2026-06-02T10:00:00.000Z',
    },
  },
};

const pointsChangeSchema = {
  type: 'object',
  properties: {
    userId: { type: 'integer', example: 1 },
    points: { type: 'integer', example: 999 },
    balanceAfter: { type: 'integer', example: 1999 },
    record: pointRecordSchema,
  },
};

@ApiTags('points')
@ApiExtraModels(ResponseDto)
@Controller('points')
export class PointsController {
  constructor(private readonly pointsService: PointsService) {}

  @Get('balance')
  @ApiOperation({ summary: '查询积分余额' })
  @ApiQuery({ name: 'userId', type: Number, example: 1 })
  @ApiOkResponse({
    schema: responseSchema({
      type: 'object',
      properties: {
        userId: { type: 'integer', example: 1 },
        balance: { type: 'integer', example: 1200 },
      },
    }),
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  getBalance(@Query('userId', ParseIntPipe) userId: number) {
    return this.pointsService.getBalance(userId);
  }

  @Get('records')
  @ApiOperation({ summary: '查询积分明细' })
  @ApiOkResponse({
    schema: responseSchema({
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: pointRecordSchema,
        },
        total: { type: 'integer', example: 1 },
        page: { type: 'integer', example: 1 },
        pageSize: { type: 'integer', example: 10 },
      },
    }),
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  findRecords(@Query() query: FindPointRecordsDto) {
    return this.pointsService.findRecords(query);
  }

  @Post('earn/order')
  @ApiOperation({ summary: '下单成功发放积分' })
  @ApiOkResponse({ schema: responseSchema(pointsChangeSchema) })
  @ApiBadRequestResponse({ description: 'Invalid amount or points' })
  @ApiConflictResponse({ description: 'Duplicated points operation' })
  @ApiNotFoundResponse({ description: 'User not found' })
  earnByOrder(@Body() dto: EarnOrderPointsDto) {
    return this.pointsService.earnByOrder(dto);
  }

  @Post('add')
  @Roles(UserRole.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: '管理员发放积分' })
  @ApiOkResponse({ schema: responseSchema(pointsChangeSchema) })
  @ApiBadRequestResponse({ description: 'Invalid points' })
  //出现场景： 当请求参数无效时返回 400 状态码
  // 积分数值为负数或超出合理范围
  // 请求体缺少必需的参数
  // 积分变更金额格式不正确
  // 验证规则不满足（如超过每日最大积分数）
  @ApiConflictResponse({ description: 'Duplicated points operation' })
  //   出现场景： 当发生冲突操作时返回 409 状态码

  // 尝试创建重复的积分记录（如重复奖励）
  // 同一订单或活动已产生过积分
  // 并发操作导致的数据冲突
  // 防重机制检测到相同的操作已被执行
  @ApiForbiddenResponse({ description: 'Admin role required' })
  //   出现场景： 当权限不足时返回 403 状态码

  // 普通用户尝试访问管理员专用接口
  // 缺少必要的角色权限（通过 RolesGuard 检查）
  // JWT Token 中的角色信息不足以访问此资源
  // 权限验证中间件阻止访问
  @ApiNotFoundResponse({ description: 'User not found' })
  //   出现场景： 当目标资源不存在时返回 404 状态码

  // 尝试为不存在的用户添加积分
  // 查询的用户 ID 在数据库中找不到
  // 关联的用户账户已被删除
  // 通过用户 ID 查找时没有匹配的记录
  addPoints(@Body() dto: AddPointsDto) {
    return this.pointsService.addPoints(dto);
  }

  @Post('deduct')
  @ApiOperation({ summary: '扣减积分' })
  @ApiOkResponse({ schema: responseSchema(pointsChangeSchema) })
  @ApiBadRequestResponse({
    description: 'Invalid points or insufficient points',
  })
  @ApiConflictResponse({ description: 'Duplicated points operation' })
  @ApiNotFoundResponse({ description: 'User not found' })
  deductPoints(@Body() dto: DeductPointsDto) {
    return this.pointsService.deductPoints(dto);
  }
}

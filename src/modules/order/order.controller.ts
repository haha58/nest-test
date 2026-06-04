import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ResponseDto } from '@common/dto/response.dto';
import { OrderStatus } from '@generated/prisma/client';
import { responseSchema } from '@common/utils/swagger-response.util';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersDto } from './dto/find-orders.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrderService } from './order.service';

const orderSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 1 },
    orderNo: { type: 'string', example: 'ORD1717370000000ABC1' },
    userId: { type: 'integer', example: 1 },
    totalAmount: { type: 'string', example: '99.99' },
    status: {
      type: 'string',
      enum: Object.values(OrderStatus),
      example: OrderStatus.PENDING,
    },
    remark: { type: 'string', nullable: true, example: '备注信息' },
    createdAt: {
      type: 'string',
      format: 'date-time',
      example: '2026-06-02T10:00:00.000Z',
    },
    updatedAt: {
      type: 'string',
      format: 'date-time',
      example: '2026-06-02T10:00:00.000Z',
    },
  },
};

@ApiTags('orders')
@ApiExtraModels(ResponseDto)
@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @ApiOperation({ summary: 'Create order' })
  @ApiCreatedResponse({ schema: responseSchema(orderSchema) })
  create(@Body() createOrderDto: CreateOrderDto) {
    return this.orderService.create(createOrderDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get order list' })
  @ApiOkResponse({
    schema: responseSchema({
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: orderSchema,
        },
        total: { type: 'integer', example: 1 },
        page: { type: 'integer', example: 1 },
        pageSize: { type: 'integer', example: 10 },
      },
    }),
  })
  findAll(@Query() query: FindOrdersDto) {
    return this.orderService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order detail' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ schema: responseSchema(orderSchema) })
  @ApiNotFoundResponse({ description: 'Order not found' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.orderService.findOne(id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ schema: responseSchema(orderSchema) })
  @ApiNotFoundResponse({ description: 'Order not found' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateOrderStatusDto: UpdateOrderStatusDto,
  ) {
    return this.orderService.updateStatus(id, updateOrderStatusDto.status);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel order (only pending orders)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ schema: responseSchema(orderSchema) })
  @ApiNotFoundResponse({ description: 'Order not found' })
  cancel(@Param('id', ParseIntPipe) id: number) {
    return this.orderService.cancel(id);
  }
}

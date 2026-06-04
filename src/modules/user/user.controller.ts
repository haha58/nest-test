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
import { Role } from '@generated/prisma/client';
import { responseSchema } from '@common/utils/swagger-response.util';
import { CreateUserDto } from './dto/create-user.dto';
import { FindUsersDto } from './dto/find-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserService } from './user.service';

const userSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 1 },
    username: { type: 'string', example: 'alice' },
    email: { type: 'string', example: 'alice@example.com' },
    role: { type: 'string', enum: Object.values(Role), example: Role.USER },
    isActive: { type: 'boolean', example: true },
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
    deletedAt: {
      type: 'string',
      format: 'date-time',
      nullable: true,
      example: null,
    },
  },
};

@ApiTags('users') //作用：给当前 Controller 在 Swagger 页面里分组，Swagger 文档里会出现一个 users 分组
@ApiExtraModels(ResponseDto) //告诉 Swagger：ResponseDto 这个模型也要加入文档 schema。
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({ summary: 'Create user' }) //定义 API 操作的基本信息， summary为 API 端点提供简短描述
  @ApiCreatedResponse({ schema: responseSchema(userSchema) }) //定义 API 成功创建资源时的响应信息（HTTP 201 状态码）
  create(@Body() createUserDto: CreateUserDto) {
    //从请求体中提取数据并验证，符合 CreateUserDto 格式，然后调用 userService.create 方法创建用户
    return this.userService.create(createUserDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get user list' })
  @ApiOkResponse({
    schema: responseSchema({
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: userSchema,
        },
        total: { type: 'integer', example: 1 },
        page: { type: 'integer', example: 1 },
        pageSize: { type: 'integer', example: 10 },
      },
    }),
  })
  findAll(@Query() query: FindUsersDto) {
    return this.userService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user detail' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ schema: responseSchema(userSchema) })
  @ApiNotFoundResponse({ description: 'User not found' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.userService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update user' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ schema: responseSchema(userSchema) })
  @ApiNotFoundResponse({ description: 'User not found' })
  update(
    @Param('id', ParseIntPipe) id: number, // ParseIntPipe将字符串类型的参数转换为整数类型
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.userService.update(id, updateUserDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete user' })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ schema: responseSchema(userSchema) })
  @ApiNotFoundResponse({ description: 'User not found' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.userService.remove(id);
  }
}

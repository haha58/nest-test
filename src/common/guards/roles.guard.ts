import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@generated/prisma/client';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * 扩展 Request 类型，添加 user 属性
 * 定义请求对象中用户信息的类型结构
 */
type RequestWithUser = {
  user?: {
    role?: Role; // 用户角色，可能为空
  };
};

/**
 * 角色守卫 (RolesGuard)
 * 用于验证当前用户是否具有访问特定资源的角色权限
 * 实现 CanActivate 接口，作为 NestJS 的守卫使用
 */
@Injectable()
export class RolesGuard implements CanActivate {
  /**
   * 构造函数
   * @param reflector - NestJS 的反射器服务，用于获取装饰器元数据
   */
  constructor(private readonly reflector: Reflector) {}

  /**
   * 检查当前用户是否具有访问权限
   * @param context - 执行上下文，包含请求相关信息
   * @returns boolean - 是否允许访问
   * @throws ForbiddenException - 当用户角色不符合要求时抛出异常
   */
  canActivate(context: ExecutionContext): boolean {
    // 从装饰器中获取目标处理器或类上定义的角色要求
    // getAllAndOverride 方法会获取所有级别的装饰器值并返回最高优先级的值
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(), // 获取方法级别装饰器
      context.getClass(), // 获取类级别装饰器
    ]);

    // 如果没有定义角色要求，则允许访问（开放访问）
    if (!roles || roles.length === 0) {
      return true;
    }

    // 从请求上下文中获取 HTTP 请求对象
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    // 获取当前登录用户的角色
    const userRole = request.user?.role;

    // 检查用户角色是否存在于允许的角色列表中
    // 如果用户没有角色或角色不在允许列表中，则抛出禁止访问异常
    if (!userRole || !roles.includes(userRole)) {
      throw new ForbiddenException('Forbidden resource'); // 抛出禁止访问异常
    }

    // 用户角色符合要求，允许访问
    return true;
  }
}

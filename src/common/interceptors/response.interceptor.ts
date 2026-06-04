import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { ResponseDto } from '../dto/response.dto';

/**
 * 响应拦截器
 * 统一处理所有 HTTP 响应，将其包装为标准格式
 */
@Injectable()
export class ResponseInterceptor<TData> implements NestInterceptor<
  TData,
  ResponseDto<TData>
> {
  /**
   * 拦截请求处理过程
   * 将原始响应数据包装为统一格式 { code, data, message }
   * @param _context 执行上下文
   * @param next 调用处理器
   * @returns 包装后的响应数据流
   */
  intercept(
    _context: ExecutionContext, // 执行上下文参数（未使用，用下划线前缀标识）
    next: CallHandler<TData>, // 下一个处理句柄
  ): Observable<ResponseDto<TData>> {
    // 使用 RxJS 的 map 操作符对响应数据进行转换
    return next.handle().pipe(
      map((data) => ({
        code: 0, // 响应状态码，0 表示成功
        data, // 原始响应数据
        message: 'ok', // 响应消息
      })),
    );
  }
}

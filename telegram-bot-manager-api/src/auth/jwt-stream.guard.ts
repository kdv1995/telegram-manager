import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class JwtStreamGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token =
      (request.query?.token as string | undefined)?.toString() ||
      this.extractAuthHeader(request);

    if (!token) {
      throw new UnauthorizedException('Missing token');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token);
      request.user = { userId: payload.sub, email: payload.email };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  private extractAuthHeader(request: any): string | undefined {
    const header = request.headers?.authorization as string | undefined;
    if (!header) return undefined;
    const [type, value] = header.split(' ');
    if (type?.toLowerCase() !== 'bearer' || !value) return undefined;
    return value;
  }
}

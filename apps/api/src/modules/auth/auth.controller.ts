import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './services/auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { CurrentUserDto } from './dto/current-user.dto';
import { Public } from '@/common/decorators/public.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { AllowPendingPasswordChange } from '@/common/decorators/allow-pending-password-change.decorator';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { buildRefreshTokenCookieOptions } from './utils/refresh-token-cookie.options';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Throttle({
    auth: {
      limit: () => (process.env.NODE_ENV === 'test' ? 1000 : 5),
      ttl: 60000,
    },
  })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'User login',
    description: 'Authenticate with username/email and password to receive JWT access and refresh tokens.',
  })
  @ApiResponse({
    status: 200,
    description: 'Authentication successful',
    type: AuthResponseDto,
  })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const result = await this.authService.login(dto, { ipAddress, userAgent });

    // Deliver refresh token via HttpOnly cookie for security
    res.cookie(
      'refresh_token',
      result.refreshToken,
      buildRefreshTokenCookieOptions(this.configService),
    );

    return result;
  }

  @Public()
  @Throttle({
    auth: {
      limit: () => (process.env.NODE_ENV === 'test' ? 1000 : 20),
      ttl: 60000,
    },
  })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh access token',
    description: 'Rotate refresh token and obtain a fresh short-lived access token.',
  })
  @ApiResponse({
    status: 200,
    description: 'Token refreshed successfully',
    type: AuthResponseDto,
  })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    // Read from body or from HttpOnly cookie
    const token =
      dto.refreshToken ||
      (req.cookies as Record<string, string> | undefined)?.['refresh_token'];

    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const result = await this.authService.refresh(token || '', {
      ipAddress,
      userAgent,
    });

    res.cookie(
      'refresh_token',
      result.refreshToken,
      buildRefreshTokenCookieOptions(this.configService),
    );

    return result;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @AllowPendingPasswordChange()
  @ApiOperation({
    summary: 'User logout',
    description: 'Invalidate current refresh session and clear cookie.',
  })
  @ApiResponse({ status: 200, description: 'Logged out successfully' })
  async logout(
    @CurrentUser('id') userId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    const rawRefreshToken =
      (req.cookies as Record<string, string> | undefined)?.['refresh_token'];

    res.clearCookie('refresh_token', buildRefreshTokenCookieOptions(this.configService));
    return this.authService.logout(rawRefreshToken, userId);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @AllowPendingPasswordChange()
  @ApiOperation({
    summary: 'Logout from all devices',
    description: 'Invalidate all active refresh sessions for the current user.',
  })
  @ApiResponse({ status: 200, description: 'All active sessions terminated' })
  async logoutAll(
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    res.clearCookie('refresh_token', buildRefreshTokenCookieOptions(this.configService));
    return this.authService.logoutAll(userId);
  }

  @Get('me')
  @ApiBearerAuth()
  @AllowPendingPasswordChange()
  @ApiOperation({
    summary: 'Current user profile',
    description: 'Retrieve current authenticated user profile, assigned roles, and permission codes.',
  })
  @ApiResponse({
    status: 200,
    description: 'Profile retrieved successfully',
    type: CurrentUserDto,
  })
  async getProfile(@CurrentUser('id') userId: string): Promise<CurrentUserDto> {
    return this.authService.getProfile(userId);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @AllowPendingPasswordChange()
  @ApiOperation({
    summary: 'Change account password',
    description: 'Update account password with current-password verification. Revokes all existing sessions.',
  })
  @ApiResponse({ status: 200, description: 'Password changed successfully' })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ): Promise<{ message: string }> {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.authService.changePassword(userId, dto, {
      ipAddress,
      userAgent,
    });
  }
}


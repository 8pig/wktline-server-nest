import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import {
  AddTestCaseActorsDto,
  AddTestCaseLockDto,
  CreateTestCaseDto,
  DelTestCaseActorsDto,
  DelTestCaseDto,
  DelTestCaseLockDto,
  GetCaseDetailQueryDto,
  GetTestCaseListDto,
  UpdateTestCaseDto,
} from './dto/test-case.dto.js';
import { TestCaseService } from './test-case.service.js';

@Controller('test-case')
export class TestCaseController {
  constructor(private readonly testCaseService: TestCaseService) {}

  @Get('getCaseDetail')
  getCaseDetail(@Query() query: GetCaseDetailQueryDto) {
    return this.testCaseService.getCaseDetail(query.id);
  }

  @Post('getCaseList')
  @HttpCode(200)
  getCaseList(@Body() dto: GetTestCaseListDto) {
    return this.testCaseService.getCaseList(dto);
  }

  @Post('createCase')
  @HttpCode(200)
  async createCase(@CurrentUser() user: AuthUser, @Body() dto: CreateTestCaseDto) {
    await this.testCaseService.createCase(user.uid, user.role, dto);
    return null;
  }

  /** Legacy path typo `dekCase` is kept as-is (frontend depends on it). */
  @Post('dekCase')
  @HttpCode(200)
  async delCase(@CurrentUser() user: AuthUser, @Body() dto: DelTestCaseDto) {
    await this.testCaseService.delCase(user.uid, user.role, dto);
    return null;
  }

  @Post('updateCase')
  @HttpCode(200)
  async updateCase(@CurrentUser() user: AuthUser, @Body() dto: UpdateTestCaseDto) {
    await this.testCaseService.updateCase(user.uid, user.role, dto);
    return null;
  }

  @Post('addCaseActors')
  @HttpCode(200)
  async addCaseActors(@Body() dto: AddTestCaseActorsDto) {
    await this.testCaseService.addCaseActors(dto);
    return null;
  }

  @Post('delCaseActors')
  @HttpCode(200)
  async delCaseActors(@Body() dto: DelTestCaseActorsDto) {
    await this.testCaseService.delCaseActors(dto);
    return null;
  }

  @Post('addCaseLock')
  @HttpCode(200)
  async addCaseLock(@CurrentUser() user: AuthUser, @Body() dto: AddTestCaseLockDto) {
    await this.testCaseService.addCaseLock(user.uid, dto.Id);
    return null;
  }

  @Post('delCaseLock')
  @HttpCode(200)
  async delCaseLock(@CurrentUser() user: AuthUser, @Body() dto: DelTestCaseLockDto) {
    await this.testCaseService.delCaseLock(user.uid, dto.Id);
    return null;
  }
}

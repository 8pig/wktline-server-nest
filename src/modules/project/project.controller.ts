import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '../../common/auth.types.js';
import type { AuthUser } from '../../common/auth.types.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { ProjectRoleGuard } from '../../common/guards/project-role.guard.js';
import {
  AddProjectUserByIdsDto,
  CreateProjectDto,
  CreateProjectGroupDto,
  DelInviteCodeDto,
  DelProjectDto,
  DelProjectGroupDto,
  DelProjectUserByIdsDto,
  GenProjectInviteCodeDto,
  GetProjectGroupListDto,
  GetProjectInfoQueryDto,
  GetProjectInviteInfoDto,
  GetProjectInviteListDto,
  GetProjectListDto,
  GetProjectUserDto,
  InJoinInviteDto,
  UpdateProjectDto,
  UpdateProjectGroupDto,
  UpdateProjectUserRoleDto,
} from './dto/project.dto.js';
import { ProjectInviteService } from './project-invite.service.js';
import { ProjectUserService } from './project-user.service.js';
import { ProjectService } from './project.service.js';

@Controller('project')
export class ProjectController {
  constructor(
    private readonly projectService: ProjectService,
    private readonly projectUserService: ProjectUserService,
    private readonly projectInviteService: ProjectInviteService,
  ) {}

  // ------------------------------ project ------------------------------

  @Post('createProject')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createProject(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectDto) {
    return this.projectService.createProject(user.uid, dto);
  }

  @Post('delProject')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  async delProject(@Body() dto: DelProjectDto) {
    await this.projectService.delProject(dto.projectId);
    return null;
  }

  @Get('getProjectInfo')
  getProjectInfo(@CurrentUser() user: AuthUser, @Query() query: GetProjectInfoQueryDto) {
    return this.projectService.getProjectInfo(user.uid, user.role, query.id);
  }

  /** Frontend/OpenAPI use POST; legacy cmd.go bound GET. Both are accepted. */
  @Post('getProjectList')
  @HttpCode(200)
  getProjectList(@CurrentUser() user: AuthUser, @Body() dto: GetProjectListDto) {
    return this.projectService.getProjectList(user.uid, user.role, dto);
  }

  @Get('getProjectList')
  getProjectListLegacy(@CurrentUser() user: AuthUser, @Query() query: GetProjectListDto) {
    return this.projectService.getProjectList(user.uid, user.role, query);
  }

  @Post('updateProject')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async updateProject(@CurrentUser() user: AuthUser, @Body() dto: UpdateProjectDto) {
    await this.projectService.updateProject(user.uid, user.role, dto);
    return null;
  }

  // --------------------------- project group ---------------------------

  @Post('createProjectGroup')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createProjectGroup(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectGroupDto) {
    return this.projectService.createProjectGroup(user.uid, dto);
  }

  @Post('delProjectGroup')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  async delProjectGroup(@Body() dto: DelProjectGroupDto) {
    await this.projectService.delProjectGroup(dto.id);
    return null;
  }

  @Post('updateProjectGroup')
  @HttpCode(200)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  async updateProjectGroup(@CurrentUser() user: AuthUser, @Body() dto: UpdateProjectGroupDto) {
    await this.projectService.updateProjectGroup(user.uid, dto);
    return null;
  }

  @Get('getProjectGroupList')
  getProjectGroupList(@Query() query: GetProjectGroupListDto) {
    return this.projectService.getProjectGroupList(query);
  }

  // --------------------------- project user ----------------------------

  @Get('getProjectUser')
  getProjectUser(@Query() query: GetProjectUserDto) {
    return this.projectUserService.getProjectUserList(query);
  }

  @Post('addProjectUserByIds')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async addProjectUserByIds(@CurrentUser() user: AuthUser, @Body() dto: AddProjectUserByIdsDto) {
    await this.projectUserService.addProjectUserByIds(user.uid, dto);
    return null;
  }

  @Post('delProjectUserByIds')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async delProjectUserByIds(@CurrentUser() user: AuthUser, @Body() dto: DelProjectUserByIdsDto) {
    await this.projectUserService.delProjectUserByIds(user.uid, dto);
    return null;
  }

  @Post('updateProjectUserRole')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async updateProjectUserRole(@Body() dto: UpdateProjectUserRoleDto) {
    await this.projectUserService.updateProjectUserRole(dto);
    return null;
  }

  // -------------------------- project invite ---------------------------

  @Post('genInviteCode')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  genInviteCode(@CurrentUser() user: AuthUser, @Body() dto: GenProjectInviteCodeDto) {
    return this.projectInviteService.genInviteCode(user.uid, dto);
  }

  @Post('delInviteCode')
  @HttpCode(200)
  @UseGuards(ProjectRoleGuard)
  async delInviteCode(@CurrentUser() user: AuthUser, @Body() dto: DelInviteCodeDto) {
    await this.projectInviteService.delInviteCode(user.uid, dto.code);
    return null;
  }

  @Get('getInviteInfo')
  getInviteInfo(@CurrentUser() user: AuthUser, @Query() query: GetProjectInviteInfoDto) {
    return this.projectInviteService.getInviteInfo(user.uid, query.code);
  }

  @Post('inJoinInvite')
  @HttpCode(200)
  async inJoinInvite(@CurrentUser() user: AuthUser, @Body() dto: InJoinInviteDto) {
    await this.projectInviteService.inJoinInvite(user.uid, dto.code);
    return null;
  }

  /** Frontend/OpenAPI use POST; legacy cmd.go bound GET. Both are accepted. */
  @Post('getInviteList')
  @HttpCode(200)
  getInviteList(@CurrentUser() user: AuthUser, @Body() dto: GetProjectInviteListDto) {
    return this.projectInviteService.getMyInviteList(user.uid, dto.projectId);
  }

  @Get('getInviteList')
  getInviteListLegacy(@CurrentUser() user: AuthUser, @Query() query: GetProjectInviteListDto) {
    return this.projectInviteService.getMyInviteList(user.uid, query.projectId);
  }
}

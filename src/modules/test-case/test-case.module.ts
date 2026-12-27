import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestCase } from '../../database/entities.js';
import { TestCaseController } from './test-case.controller.js';
import { TestCaseService } from './test-case.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([TestCase])],
  controllers: [TestCaseController],
  providers: [TestCaseService],
})
export class TestCaseModule {}

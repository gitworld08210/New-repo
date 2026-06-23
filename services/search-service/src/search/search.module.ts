import { Module } from '@nestjs/common';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';
import { IndexerService } from './indexer.service';

@Module({
  controllers: [SearchController],
  providers: [SearchService, IndexerService],
  exports: [SearchService, IndexerService],
})
export class SearchModule {}

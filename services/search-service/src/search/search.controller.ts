import { Controller, Get, Query } from '@nestjs/common';
import { SearchService, SearchType } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  async search(
    @Query('q') query: string,
    @Query('type') type?: SearchType,
    @Query('limit') limit?: string
  ) {
    return this.searchService.search(query, type, Number(limit) || 20);
  }

  @Get('autocomplete')
  async autocomplete(
    @Query('q') prefix: string,
    @Query('type') type?: SearchType,
    @Query('limit') limit?: string
  ) {
    const suggestions = await this.searchService.autocomplete(prefix, type, Number(limit) || 10);
    return { suggestions };
  }

  @Get('trending')
  async getTrending(@Query('limit') limit?: string) {
    return this.searchService.getTrendingHashtags(Number(limit) || 20);
  }
}

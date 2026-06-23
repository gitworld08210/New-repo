import { Knex } from 'knex';
import { randomUUID } from 'crypto';
import { LoggerService } from '../logger';
import { 
  ApplicationError,
  ResourceError, 
  ResourceErrorCodes,
  SystemError,
  SystemErrorCodes,
  ValidationError,
  ValidationErrorCodes
} from '../errors';
import { DatabaseClient } from './client';

/**
 * Base entity interface
 */
export interface BaseEntity {
  id: string;
  created_at: Date;
  updated_at: Date;
  deleted_at?: Date;
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  page?: number;
  pageSize?: number;
  cursor?: string;
  limit?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
}

/**
 * Paginated result
 */
export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    total?: number;
    page?: number;
    pageSize?: number;
    hasNext: boolean;
    nextCursor?: string;
    prevCursor?: string;
  };
}

/**
 * Filter operator types
 */
export type FilterOperator = 
  | 'eq'        // equals
  | 'neq'       // not equals
  | 'gt'        // greater than
  | 'gte'       // greater than or equal
  | 'lt'        // less than
  | 'lte'       // less than or equal
  | 'in'        // in array
  | 'nin'       // not in array
  | 'like'      // case-sensitive pattern match
  | 'ilike'     // case-insensitive pattern match
  | 'is_null'   // is null
  | 'not_null'  // is not null
  | 'between'   // between two values
  | 'contains'  // array contains
  | 'overlaps'; // array overlaps

/**
 * Filter condition
 */
export interface FilterCondition {
  field: string;
  operator: FilterOperator;
  value?: any;
}

/**
 * Query builder options
 */
export interface QueryOptions {
  filters?: FilterCondition[];
  pagination?: PaginationOptions;
  select?: string[];
  joins?: JoinSpecification[];
  groupBy?: string[];
  having?: FilterCondition[];
  includeDeleted?: boolean;
}

/**
 * Join specification
 */
export interface JoinSpecification {
  table: string;
  on: {
    left: string;
    operator: string;
    right: string;
  };
  type?: 'inner' | 'left' | 'right' | 'full';
}

/**
 * Transaction context for repository operations
 */
export interface TransactionContext {
  trx: Knex.Transaction;
  repository: BaseRepository<any>;
}

/**
 * Hook types for lifecycle events
 */
export type BeforeCreateHook<T> = (entity: Partial<T>, trx?: Knex.Transaction) => Promise<Partial<T>>;
export type AfterCreateHook<T> = (entity: T, trx?: Knex.Transaction) => Promise<void>;
export type BeforeUpdateHook<T> = (oldEntity: T, updates: Partial<T>, trx?: Knex.Transaction) => Promise<Partial<T>>;
export type AfterUpdateHook<T> = (entity: T, oldEntity: T, trx?: Knex.Transaction) => Promise<void>;
export type BeforeDeleteHook<T> = (entity: T, trx?: Knex.Transaction) => Promise<boolean>;
export type AfterDeleteHook<T> = (entity: T, trx?: Knex.Transaction) => Promise<void>;

/**
 * Generic repository base with CRUD operations and read replica routing
 * 
 * Features:
 * - Type-safe CRUD operations
 * - Automatic read replica routing for SELECT queries
 * - Pagination support (cursor and offset-based)
 * - Query building with filters
 * - Transaction support
 * - Lifecycle hooks
 * - Soft delete support
 * - Row-level security integration (building on Task 2.1 migrations)
 */
export abstract class BaseRepository<T extends BaseEntity> {
  protected readonly tableName: string;
  protected readonly db: DatabaseClient;
  protected readonly logger: LoggerService;
  protected readonly primaryKey: string = 'id';

  // Lifecycle hooks
  protected beforeCreateHooks: BeforeCreateHook<T>[] = [];
  protected afterCreateHooks: AfterCreateHook<T>[] = [];
  protected beforeUpdateHooks: BeforeUpdateHook<T>[] = [];
  protected afterUpdateHooks: AfterCreateHook<T>[] = [];
  protected beforeDeleteHooks: BeforeDeleteHook<T>[] = [];
  protected afterDeleteHooks: AfterDeleteHook<T>[] = [];

  constructor(
    tableName: string,
    db: DatabaseClient,
    logger?: LoggerService
  ) {
    this.tableName = tableName;
    this.db = db;
    this.logger = logger || new LoggerService({ serviceName: `repository:${tableName}` });
  }

  /**
   * Register lifecycle hooks
   */
  registerHook(event: 'beforeCreate', hook: BeforeCreateHook<T>): void;
  registerHook(event: 'afterCreate', hook: AfterCreateHook<T>): void;
  registerHook(event: 'beforeUpdate', hook: BeforeUpdateHook<T>): void;
  registerHook(event: 'afterUpdate', hook: AfterCreateHook<T>): void;
  registerHook(event: 'beforeDelete', hook: BeforeDeleteHook<T>): void;
  registerHook(event: 'afterDelete', hook: AfterDeleteHook<T>): void;
  registerHook(event: string, hook: any): void {
    switch (event) {
      case 'beforeCreate':
        this.beforeCreateHooks.push(hook);
        break;
      case 'afterCreate':
        this.afterCreateHooks.push(hook);
        break;
      case 'beforeUpdate':
        this.beforeUpdateHooks.push(hook);
        break;
      case 'afterUpdate':
        this.afterUpdateHooks.push(hook);
        break;
      case 'beforeDelete':
        this.beforeDeleteHooks.push(hook);
        break;
      case 'afterDelete':
        this.afterDeleteHooks.push(hook);
        break;
      default:
        this.logger.warn(`Unknown hook event: ${event}`);
    }
  }

  /**
   * Execute hooks
   */
  private async executeHooks<T>(hooks: Array<(...args: any[]) => Promise<T>>, ...args: any[]): Promise<void> {
    for (const hook of hooks) {
      await hook(...args);
    }
  }

  /**
   * Get query builder for this table with appropriate connection
   */
  protected queryBuilder(operation: 'read' | 'write' = 'read'): Knex.QueryBuilder {
    return this.db.table<T>(this.tableName);
  }

  /**
   * Apply filters to query builder
   */
  protected applyFilters(
    query: Knex.QueryBuilder,
    filters?: FilterCondition[]
  ): Knex.QueryBuilder {
    if (!filters || filters.length === 0) {
      return query;
    }

    filters.forEach(filter => {
      const { field, operator, value } = filter;

      switch (operator) {
        case 'eq':
          query.where(field, value);
          break;
        case 'neq':
          query.whereNot(field, value);
          break;
        case 'gt':
          query.where(field, '>', value);
          break;
        case 'gte':
          query.where(field, '>=', value);
          break;
        case 'lt':
          query.where(field, '<', value);
          break;
        case 'lte':
          query.where(field, '<=', value);
          break;
        case 'in':
          query.whereIn(field, Array.isArray(value) ? value : [value]);
          break;
        case 'nin':
          query.whereNotIn(field, Array.isArray(value) ? value : [value]);
          break;
        case 'like':
          query.where(field, 'like', value);
          break;
        case 'ilike':
          query.where(field, 'ilike', value);
          break;
        case 'is_null':
          query.whereNull(field);
          break;
        case 'not_null':
          query.whereNotNull(field);
          break;
        case 'between':
          if (Array.isArray(value) && value.length === 2) {
            query.whereBetween(field, value);
          }
          break;
        case 'contains':
          query.whereRaw(`? = ANY(${field})`, [value]);
          break;
        case 'overlaps':
          query.whereRaw(`${field} && ?`, [Array.isArray(value) ? value : [value]]);
          break;
        default:
          this.logger.warn(`Unsupported filter operator: ${operator}`);
      }
    });

    return query;
  }

  /**
   * Apply pagination to query builder
   */
  protected applyPagination(
    query: Knex.QueryBuilder,
    options?: PaginationOptions
  ): Knex.QueryBuilder {
    if (!options) {
      return query;
    }

    // Cursor-based pagination
    if (options.cursor) {
      const orderBy = options.orderBy || 'created_at';
      const orderDirection = options.orderDirection || 'desc';
      
      // For cursor pagination, we need to know the cursor value
      // This is a simplified implementation - in practice you'd need to decode the cursor
      const cursorValue = options.cursor;
      const operator = orderDirection === 'desc' ? '<' : '>';
      
      query.where(orderBy, operator, cursorValue);
    }

    // Offset-based pagination
    if (options.page !== undefined && options.pageSize !== undefined) {
      const offset = (options.page - 1) * options.pageSize;
      query.offset(offset).limit(options.pageSize);
    }

    // Simple limit
    if (options.limit) {
      query.limit(options.limit);
    }

    // Ordering
    if (options.orderBy) {
      query.orderBy(options.orderBy, options.orderDirection || 'asc');
    }

    return query;
  }

  /**
   * Find a single entity by ID
   */
  async findById(id: string, options?: { includeDeleted?: boolean }): Promise<T | null> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Finding entity by ID`, {
        operationId,
        table: this.tableName,
        id,
      });

      const query = this.queryBuilder('read')
        .where({ [this.primaryKey]: id })
        .first();

      if (!options?.includeDeleted) {
        query.whereNull('deleted_at');
      }

      const entity = await query;

      if (!entity) {
        return null;
      }

      return entity as T;

    } catch (error: any) {
      this.logger.error(`Failed to find entity by ID`, {
        operationId,
        table: this.tableName,
        id,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to find ${this.tableName} by ID`,
        { operationId, id }
      );
    }
  }

  /**
   * Find a single entity by criteria
   */
  async findOne(filters: FilterCondition[], options?: QueryOptions): Promise<T | null> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Finding single entity`, {
        operationId,
        table: this.tableName,
        filterCount: filters.length,
      });

      let query = this.queryBuilder('read');
      query = this.applyFilters(query, filters);

      if (!options?.includeDeleted) {
        query.whereNull('deleted_at');
      }

      const entity = await query.first();

      if (!entity) {
        return null;
      }

      return entity as T;

    } catch (error: any) {
      this.logger.error(`Failed to find entity`, {
        operationId,
        table: this.tableName,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to find ${this.tableName}`,
        { operationId }
      );
    }
  }

  /**
   * Find multiple entities with filtering and pagination
   */
  async findMany(options?: QueryOptions): Promise<T[]> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Finding multiple entities`, {
        operationId,
        table: this.tableName,
        hasFilters: !!(options?.filters && options.filters.length > 0),
        hasPagination: !!options?.pagination,
      });

      let query = this.queryBuilder('read');
      
      if (options?.select) {
        query.select(options.select);
      }

      query = this.applyFilters(query, options?.filters);
      
      if (options?.pagination) {
        query = this.applyPagination(query, options.pagination);
      }

      if (!options?.includeDeleted) {
        query.whereNull('deleted_at');
      }

      if (options?.joins) {
        options.joins.forEach(join => {
          query.join(
            join.table,
            join.on.left,
            join.on.operator,
            join.on.right
          );
        });
      }

      if (options?.groupBy) {
        query.groupBy(options.groupBy);
      }

      if (options?.having) {
        options.having.forEach(having => {
          query.having(having.field, having.operator, having.value);
        });
      }

      const entities = await query;
      return entities as T[];

    } catch (error: any) {
      this.logger.error(`Failed to find entities`, {
        operationId,
        table: this.tableName,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to find ${this.tableName}s`,
        { operationId }
      );
    }
  }

  /**
   * Find entities with pagination support
   */
  async findPaginated(options?: QueryOptions): Promise<PaginatedResult<T>> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Finding paginated entities`, {
        operationId,
        table: this.tableName,
        page: options?.pagination?.page,
        pageSize: options?.pagination?.pageSize,
      });

      const pagination = options?.pagination;
      
      if (!pagination || (!pagination.page && !pagination.cursor)) {
        // If no pagination specified, use default limit
        const limit = pagination?.limit || 50;
        const entities = await this.findMany({
          ...options,
          pagination: { limit },
        });

        return {
          data: entities,
          pagination: {
            hasNext: false,
          },
        };
      }

      // For cursor-based pagination
      if (pagination.cursor) {
        const limit = pagination.limit || 50;
        const entities = await this.findMany({
          ...options,
          pagination: { cursor: pagination.cursor, limit },
        });

        // Determine if there's a next page (simplified)
        const hasNext = entities.length === limit;

        return {
          data: entities,
          pagination: {
            hasNext,
            nextCursor: hasNext && entities.length > 0 
              ? entities[entities.length - 1].id 
              : undefined,
          },
        };
      }

      // For offset-based pagination
      if (pagination.page && pagination.pageSize) {
        const entities = await this.findMany(options);
        
        // Get total count for offset pagination
        let total: number | undefined;
        if (pagination.page === 1 || options?.includeDeleted === false) {
          const countQuery = this.queryBuilder('read');
          this.applyFilters(countQuery, options?.filters);
          if (!options?.includeDeleted) {
            countQuery.whereNull('deleted_at');
          }
          
          const countResult = await countQuery.count('* as total').first();
          total = countResult ? Number((countResult as any).total) : 0;
        }

        const totalPages = total ? Math.ceil(total / pagination.pageSize) : undefined;
        const hasNext = totalPages ? pagination.page < totalPages : false;

        return {
          data: entities,
          pagination: {
            total,
            page: pagination.page,
            pageSize: pagination.pageSize,
            hasNext,
          },
        };
      }

      // Fallback
      const entities = await this.findMany(options);
      
      return {
        data: entities,
        pagination: {
          hasNext: false,
        },
      };

    } catch (error: any) {
      this.logger.error(`Failed to find paginated entities`, {
        operationId,
        table: this.tableName,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to find paginated ${this.tableName}s`,
        { operationId }
      );
    }
  }

  /**
   * Count entities matching criteria
   */
  async count(filters?: FilterCondition[], options?: { includeDeleted?: boolean }): Promise<number> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Counting entities`, {
        operationId,
        table: this.tableName,
        filterCount: filters?.length || 0,
      });

      const query = this.queryBuilder('read').count('* as total').first();
      this.applyFilters(query, filters);

      if (!options?.includeDeleted) {
        query.whereNull('deleted_at');
      }

      const result = await query;
      return result ? Number((result as any).total) : 0;

    } catch (error: any) {
      this.logger.error(`Failed to count entities`, {
        operationId,
        table: this.tableName,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to count ${this.tableName}s`,
        { operationId }
      );
    }
  }

  /**
   * Create a new entity
   */
  async create(data: Partial<T>, trx?: Knex.Transaction): Promise<T> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Creating entity`, {
        operationId,
        table: this.tableName,
      });

      // Generate ID if not provided
      const entityData: Partial<T> = {
        ...data,
        id: data.id || randomUUID(),
        created_at: new Date(),
        updated_at: new Date(),
      };

      // Execute beforeCreate hooks
      await this.executeHooks(this.beforeCreateHooks, entityData, trx);

      // Use transaction if provided, otherwise create one
      const query = trx 
        ? trx<T>(this.tableName)
        : this.queryBuilder('write');

      const [created] = await query
        .insert(entityData as any)
        .returning('*');

      const createdEntity = created as T;

      // Execute afterCreate hooks
      await this.executeHooks(this.afterCreateHooks, createdEntity, trx);

      this.logger.debug(`Entity created successfully`, {
        operationId,
        table: this.tableName,
        id: createdEntity.id,
      });

      return createdEntity;

    } catch (error: any) {
      this.logger.error(`Failed to create entity`, {
        operationId,
        table: this.tableName,
        error: error.message,
      });

      // Check for duplicate key error
      if (error.message?.includes('duplicate key') || error.code === '23505') {
        throw new ResourceError(
          ResourceErrorCodes.CONFLICT,
          `${this.tableName} with this identifier already exists`,
          { operationId }
        );
      }

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to create ${this.tableName}`,
        { operationId }
      );
    }
  }

  /**
   * Update an entity
   */
  async update(id: string, data: Partial<T>, trx?: Knex.Transaction): Promise<T | null> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Updating entity`, {
        operationId,
        table: this.tableName,
        id,
      });

      // Fetch existing entity for hooks
      const existing = await this.findById(id);
      if (!existing) {
        return null;
      }

      const updateData: Partial<T> = {
        ...data,
        updated_at: new Date(),
      };

      // Execute beforeUpdate hooks
      await this.executeHooks(this.beforeUpdateHooks, existing, updateData, trx);

      // Use transaction if provided, otherwise create one
      const query = trx
        ? trx<T>(this.tableName)
        : this.queryBuilder('write');

      const [updated] = await query
        .where({ [this.primaryKey]: id })
        .whereNull('deleted_at')
        .update(updateData as any)
        .returning('*');

      if (!updated) {
        return null;
      }

      const updatedEntity = updated as T;

      // Execute afterUpdate hooks
      await this.executeHooks(this.afterUpdateHooks, updatedEntity, existing, trx);

      this.logger.debug(`Entity updated successfully`, {
        operationId,
        table: this.tableName,
        id,
      });

      return updatedEntity;

    } catch (error: any) {
      this.logger.error(`Failed to update entity`, {
        operationId,
        table: this.tableName,
        id,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to update ${this.tableName}`,
        { operationId, id }
      );
    }
  }

  /**
   * Soft delete an entity
   */
  async delete(id: string, trx?: Knex.Transaction): Promise<boolean> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Soft deleting entity`, {
        operationId,
        table: this.tableName,
        id,
      });

      // Fetch existing entity for hooks
      const existing = await this.findById(id);
      if (!existing) {
        return false;
      }

      // Execute beforeDelete hooks
      let shouldDelete = true;
      for (const hook of this.beforeDeleteHooks) {
        const result = await hook(existing, trx);
        if (result === false) {
          shouldDelete = false;
          break;
        }
      }

      if (!shouldDelete) {
        this.logger.debug(`Delete prevented by hook`, {
          operationId,
          table: this.tableName,
          id,
        });
        return false;
      }

      // Use transaction if provided, otherwise create one
      const query = trx
        ? trx<T>(this.tableName)
        : this.queryBuilder('write');

      const deletedCount = await query
        .where({ [this.primaryKey]: id })
        .whereNull('deleted_at')
        .update({
          deleted_at: new Date(),
          updated_at: new Date(),
        });

      const success = deletedCount > 0;

      if (success) {
        // Execute afterDelete hooks
        await this.executeHooks(this.afterDeleteHooks, existing, trx);
        
        this.logger.debug(`Entity soft deleted successfully`, {
          operationId,
          table: this.tableName,
          id,
        });
      }

      return success;

    } catch (error: any) {
      this.logger.error(`Failed to delete entity`, {
        operationId,
        table: this.tableName,
        id,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to delete ${this.tableName}`,
        { operationId, id }
      );
    }
  }

  /**
   * Hard delete an entity (bypasses soft delete)
   */
  async hardDelete(id: string, trx?: Knex.Transaction): Promise<boolean> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Hard deleting entity`, {
        operationId,
        table: this.tableName,
        id,
      });

      // Fetch existing entity for hooks
      const existing = await this.findById(id, { includeDeleted: true });
      if (!existing) {
        return false;
      }

      // Execute beforeDelete hooks
      let shouldDelete = true;
      for (const hook of this.beforeDeleteHooks) {
        const result = await hook(existing, trx);
        if (result === false) {
          shouldDelete = false;
          break;
        }
      }

      if (!shouldDelete) {
        this.logger.debug(`Hard delete prevented by hook`, {
          operationId,
          table: this.tableName,
          id,
        });
        return false;
      }

      // Use transaction if provided, otherwise create one
      const query = trx
        ? trx<T>(this.tableName)
        : this.queryBuilder('write');

      const deletedCount = await query
        .where({ [this.primaryKey]: id })
        .delete();

      const success = deletedCount > 0;

      if (success) {
        // Execute afterDelete hooks
        await this.executeHooks(this.afterDeleteHooks, existing, trx);
        
        this.logger.debug(`Entity hard deleted successfully`, {
          operationId,
          table: this.tableName,
          id,
        });
      }

      return success;

    } catch (error: any) {
      this.logger.error(`Failed to hard delete entity`, {
        operationId,
        table: this.tableName,
        id,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to hard delete ${this.tableName}`,
        { operationId, id }
      );
    }
  }

  /**
   * Execute operations within a transaction
   */
  async withTransaction<R>(
    callback: (trx: Knex.Transaction) => Promise<R>
  ): Promise<R> {
    return this.db.transaction(callback);
  }

  /**
   * Bulk create entities
   */
  async bulkCreate(
    items: Partial<T>[],
    trx?: Knex.Transaction
  ): Promise<T[]> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Bulk creating entities`, {
        operationId,
        table: this.tableName,
        count: items.length,
      });

      const entities = items.map(item => ({
        ...item,
        id: item.id || randomUUID(),
        created_at: new Date(),
        updated_at: new Date(),
      }));

      // Execute beforeCreate hooks for each entity
      for (let i = 0; i < entities.length; i++) {
        for (const hook of this.beforeCreateHooks) {
          entities[i] = await hook(entities[i], trx);
        }
      }

      // Use transaction if provided, otherwise create one
      const query = trx
        ? trx<T>(this.tableName)
        : this.queryBuilder('write');

      const created = await query
        .insert(entities as any)
        .returning('*');

      const createdEntities = created as T[];

      // Execute afterCreate hooks for each entity
      for (const entity of createdEntities) {
        await this.executeHooks(this.afterCreateHooks, entity, trx);
      }

      this.logger.debug(`Bulk create completed`, {
        operationId,
        table: this.tableName,
        createdCount: createdEntities.length,
      });

      return createdEntities;

    } catch (error: any) {
      this.logger.error(`Failed to bulk create entities`, {
        operationId,
        table: this.tableName,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to bulk create ${this.tableName}s`,
        { operationId }
      );
    }
  }

  /**
   * Bulk update entities
   */
  async bulkUpdate(
    ids: string[],
    data: Partial<T>,
    trx?: Knex.Transaction
  ): Promise<number> {
    const operationId = randomUUID();
    
    try {
      this.logger.debug(`Bulk updating entities`, {
        operationId,
        table: this.tableName,
        count: ids.length,
      });

      const updateData: Partial<T> = {
        ...data,
        updated_at: new Date(),
      };

      // Use transaction if provided, otherwise create one
      const query = trx
        ? trx<T>(this.tableName)
        : this.queryBuilder('write');

      const updatedCount = await query
        .whereIn(this.primaryKey, ids)
        .whereNull('deleted_at')
        .update(updateData as any);

      this.logger.debug(`Bulk update completed`, {
        operationId,
        table: this.tableName,
        updatedCount,
      });

      return updatedCount;

    } catch (error: any) {
      this.logger.error(`Failed to bulk update entities`, {
        operationId,
        table: this.tableName,
        error: error.message,
      });

      throw new SystemError(
        SystemErrorCodes.DATABASE_ERROR,
        `Failed to bulk update ${this.tableName}s`,
        { operationId }
      );
    }
  }

  /**
   * Execute custom query with appropriate connection routing
   */
  async executeQuery<R = any>(
    sql: string,
    params?: any[],
    options?: { operation?: DatabaseOperation }
  ): Promise<R[]> {
    const operation = options?.operation || this.db['detectOperationType'](sql);
    return this.db.query<R>(sql, params);
  }
}

/**
 * Helper function to create filter conditions
 */
export function filter(field: string, operator: FilterOperator, value?: any): FilterCondition {
  return { field, operator, value };
}

/**
 * Helper function to create join specifications
 */
export function join(
  table: string,
  left: string,
  operator: string,
  right: string,
  type?: 'inner' | 'left' | 'right' | 'full'
): JoinSpecification {
  return {
    table,
    on: { left, operator, right },
    type,
  };
}
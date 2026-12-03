import { DynamicModule, Logger, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { ConfigModule, ConfigService } from '@app/config';
import {
  DatabaseConnectionError,
  classifyDatabaseError,
  redactDatabaseSecrets,
} from './database-error';
import { createNestTypeOrmOptions } from './database.options';

type ConnectionOptions = DataSourceOptions & {
  readonly host?: string;
  readonly port?: number;
  readonly database?: string;
  readonly password?: string | (() => string);
  readonly url?: string;
};

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createNestTypeOrmOptions(config.database),
      dataSourceFactory: async (options) => {
        const logger = new Logger(DatabaseModule.name);
        if (!options) {
          throw new Error('Database connection options are required');
        }
        const connectionOptions = options as ConnectionOptions;
        const dataSource = new DataSource(options);
        try {
          return await dataSource.initialize();
        } catch (error: unknown) {
          const code = classifyDatabaseError(error);
          const message = error instanceof Error ? error.message : String(error);
          const safeMessage = redactDatabaseSecrets(message, [
            typeof connectionOptions.password === 'string'
              ? connectionOptions.password
              : undefined,
            connectionOptions.url,
          ]);
          const target = {
            host: connectionOptions.host,
            port: connectionOptions.port,
            database: connectionOptions.database,
          };
          logger.error({ code, target, message: safeMessage });
          throw new DatabaseConnectionError(
            code,
            safeMessage,
            target,
            [
              typeof connectionOptions.password === 'string'
                ? connectionOptions.password
                : undefined,
              connectionOptions.url,
            ],
          );
        }
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {
  static forFeature(
    entities: Parameters<typeof TypeOrmModule.forFeature>[0],
  ): DynamicModule {
    return TypeOrmModule.forFeature(entities);
  }
}

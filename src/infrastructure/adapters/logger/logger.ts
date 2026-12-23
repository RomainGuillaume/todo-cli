import pino, {type Logger as BaseLogger} from "pino";
import {LogLevel} from "./log-level.enum";
import type {LoggerOptions} from "pino";
import type {ILoggerPort} from "../../../core/ports/logger/logger-port.interface.js";

export type LoggerFnCallable<T> = (msg: T | (() => T), ...args: unknown[]) => T | undefined;

type PinoLogLevel = "debug" | "info" | "warn" | "error" | "fatal" | "trace";

const LEVEL_MAP: Record<LogLevel, PinoLogLevel> = {
    [LogLevel.DEBUG]: "debug",
    [LogLevel.INFO]: "info",
    [LogLevel.WARN]: "warn",
    [LogLevel.ERROR]: "error",
    [LogLevel.CRITICAL]: "fatal",
};

export class Logger implements ILoggerPort {
    private static level: PinoLogLevel = "info";

    public static initialize(options: LoggerOptions): void {
        Logger.level = LEVEL_MAP[options.level as LogLevel] ?? "info";
    }

    private readonly logger: BaseLogger;
    private readonly baseContext: Record<string, unknown>;

    /**
     *
     * @param loggerName
     * @param baseContext
     */
    public constructor(public readonly loggerName: string = "default", baseContext: Record<string, unknown> = {}) {
        this.logger = pino({name: loggerName, level: Logger.level}, process.stderr);
        this.baseContext = baseContext;
    }

    /**
     *
     * @param message
     * @param context
     */
    public debug(message: string, context?: Record<string, unknown>): void {
        this.log(LogLevel.DEBUG, message, undefined, context);
    }

    /**
     *
     * @param message
     * @param context
     */
    public info(message: string, context?: Record<string, unknown>): void {
        this.log(LogLevel.INFO, message, undefined, context);
    }

    /**
     *
     * @param message
     * @param context
     */
    public warn(message: string, context?: Record<string, unknown>): void {
        this.log(LogLevel.WARN, message, undefined, context);
    }

    /**
     *
     * @param message
     * @param error
     * @param context
     */
    public error(message: string, error?: Error, context?: Record<string, unknown>): void {
        this.log(LogLevel.ERROR, message, error, context);
    }

    /**
     *
     * @param message
     * @param error
     * @param context
     */
    public critical(message: string, error?: Error, context?: Record<string, unknown>): void {
        this.log(LogLevel.CRITICAL, message, error, context);
    }

    /**
     *
     * @param context
     */
    public withContext(context: Record<string, unknown>): ILoggerPort {
        return new Logger(this.loggerName, {...this.baseContext, ...context});
    }

    /**
     *
     * @param level
     * @param message
     * @param error
     * @param context
     * @private
     */
    private log(level: LogLevel, message: string, error?: Error, context?: Record<string, unknown>): void {
        const fullContext = {...this.baseContext, ...context};
        this.logger[LEVEL_MAP[level]]({context: fullContext, err: error}, message);
    }
}

import { AppError } from "../exception.js";
import { ExceptionMatriceEnum, exceptionMatrice } from "../exception.matrice.js";

export class InvalidScopeException extends AppError {
	public constructor(resource: string) {
		super(
			`The resource "${resource}" must be attached to exactly one of organization or project`,
			exceptionMatrice[ExceptionMatriceEnum.VALIDATION] + 100,
			400,
		);
		this.name = "InvalidScopeException";
	}
}

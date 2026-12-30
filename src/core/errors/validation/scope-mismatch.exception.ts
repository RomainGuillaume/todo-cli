import { AppError } from "../exception.js";
import { ExceptionMatriceEnum, exceptionMatrice } from "../exception.matrice.js";

export class ScopeMismatchException extends AppError {
	public constructor(resource: string) {
		super(
			`The resource "${resource}" does not belong to the same organization or project as the ticket`,
			exceptionMatrice[ExceptionMatriceEnum.VALIDATION] + 200,
			400,
		);
		this.name = "ScopeMismatchException";
	}
}

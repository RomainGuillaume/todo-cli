import { AppError } from "../exception.js";
import { ExceptionMatriceEnum, exceptionMatrice } from "../exception.matrice.js";

export class MissingDefaultValueException extends AppError {
	public constructor(fieldName: string) {
		super(
			`A default value is required to add the required field "${fieldName}" to a type, so that its existing tickets stay valid`,
			exceptionMatrice[ExceptionMatriceEnum.VALIDATION] + 101,
			400,
		);
		this.name = "MissingDefaultValueException";
	}
}

import type {FilterExpression} from "./filter-expression.type.js";

export type Query<T> = {
	$fields?: (keyof T)[] | undefined;
	$filters?: FilterExpression[] | undefined;
};

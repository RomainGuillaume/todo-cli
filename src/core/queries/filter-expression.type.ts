export type FilterOperator = "=" | ">=" | "<=";

export type FilterExpression = {
	field: string;
	operator: FilterOperator;
	value: string;
};

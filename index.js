// The number can carry floating point noise from earlier arithmetic, like `(0.1 + 0.2) * 10`, so the scaled value is rounded to a few significant digits past the last one that matters. Fifteen is the floor, because a value with a small whole part needs that many to absorb the noise.
function removeNoise(value) {
	const order = Math.log10(Math.abs(value));
	const significantDigits = Math.max(15, Math.ceil(order) + 3);
	// `toPrecision()` always returns a complete number, so `Number()` and `parseFloat()` agree.
	return Number(value.toPrecision(significantDigits));
}

// Select the rounding rule before checking whether the value needs rounding.
const roundingRules = {
	up: Math.ceil,
	down: Math.floor,
	towardZero: Math.trunc,
	awayFromZero(value) {
		return value >= 0 ? Math.ceil(value) : Math.floor(value);
	},
	toNearestOrEven(value) {
		// Banker's rounding - check if we're at a tie (halfway between integers)
		// The noise is already gone, so the fraction has to be exactly one half.
		if (Math.abs(value - Math.trunc(value)) === 0.5) {
			// Round to nearest even integer
			const floor = Math.floor(value);
			return floor % 2 === 0 ? floor : floor + 1;
		}

		// Not a tie, use normal rounding
		return Math.round(value);
	},
	toNearestOrAwayFromZero(value) {
		// Traditional rounding - away from zero for 0.5
		const sign = value < 0 ? -1 : 1;
		return sign * Math.round(Math.abs(value));
	},
};

function round(number, precision, roundingRule) {
	if (typeof number !== 'number') {
		throw new TypeError('Expected value to be a number');
	}

	if (typeof roundingRule !== 'string' || !Object.hasOwn(roundingRules, roundingRule)) {
		throw new TypeError(`Unknown rounding rule: ${roundingRule}`);
	}

	// A non-finite value, or a precision of `Infinity`, means there is nothing to round.
	// Neither condition has a side effect, so the order does not matter.
	if (precision === Infinity || !Number.isFinite(number)) {
		return number;
	}

	// A precision larger than `Number.MAX_SAFE_INTEGER` cannot produce a usable exponent,
	// so it is rejected instead of silently returning `NaN`.
	if (!Number.isSafeInteger(precision)) {
		throw new TypeError('Expected precision to be an integer');
	}

	// If the input is already -0, preserve it
	if (Object.is(number, -0)) {
		return number;
	}

	// Shift the decimal point by changing the exponent. Converting the entire scaled value to a number can lose the fraction before rounding.
	const [coefficient, exponent] = Math.abs(number).toExponential().split('e', 2);
	const digits = coefficient.replace('.', '');
	const wholeDigits = Number(exponent) + precision + 1;
	const fractionalDigits = digits.length - wholeDigits;

	// There are no decimals left to round, and shifting back could lose precision.
	if (fractionalDigits <= 0) {
		return number;
	}

	// With 14 or more whole digits, noise removal already preserves all 17 significant digits. Only the last whole digit and the fraction affect rounding, including ties to even.
	const prefixLength = wholeDigits >= 14 ? wholeDigits - 1 : 0;
	const sign = Math.sign(number);
	const prefix = sign * Number(digits.slice(0, prefixLength)) * 10;
	const remainder = sign * Number(`${digits.slice(prefixLength)}e-${fractionalDigits}`);

	// Use the same scaling for all rules, including ceil and floor.
	const result = prefix + roundingRules[roundingRule](removeNoise(remainder));

	// Shifting back also converts a rounded -0 to 0, as `String(-0)` is '0'.
	return Number(`${result}e${-precision}`);
}

export function roundTo(number, precision, {roundingRule = 'toNearestOrAwayFromZero'} = {}) {
	return round(number, precision, roundingRule);
}

export function roundToUp(number, precision) {
	return round(number, precision, 'up');
}

export function roundToDown(number, precision) {
	return round(number, precision, 'down');
}

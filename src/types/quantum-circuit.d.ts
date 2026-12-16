declare module 'quantum-circuit' {
  export interface ComplexNumber {
    re: number;
    im: number;
  }

  export interface QasmImportError {
    line?: number;
    col?: number;
    msg?: string;
  }

  export default class QuantumCircuit {
    numQubits: number;
    constructor(numQubits?: number);
    addGate(
      name: string,
      column: number,
      wires: number | number[],
      options?: Record<string, unknown>
    ): void;
    addMeasure(qubit: number, creg: string, cbit: number): void;
    run(initialValues?: number[]): void;
    probabilities(): number[];
    probability(qubit: number): number;
    stateAsArray(onlyNonZero?: boolean): Array<{
      index: number;
      indexBinStr: string;
      amplitude: ComplexNumber;
      amplitudeStr: string;
      chance: number;
    }>;
    stateAsSimpleArray(): ComplexNumber[];
    stateAsString(onlyNonZero?: boolean): string;
    measureAll(): number[];
    measureAllMultishot(shots?: number): Record<string, number>;
    exportToQASM(options?: Record<string, unknown>): string;
    importQASM(qasm: string, cb?: (errors: QasmImportError[]) => void): void;
  }
}

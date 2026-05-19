// ═══════════ 8-BIT CPU ENGINE ═══════════
class CPU {
    constructor() { this.reset(); }

    reset() {
        this.registers = { A: 0, B: 0, C: 0, D: 0 };
        this.PC = 0; this.SP = 0xFF; this.IR = 0; this.MAR = 0;
        this.flags = { Z: false, C: false, S: false, O: false };
        this.memory = new Uint8Array(256);
        this.halted = false; this.clockCycles = 0;
        this.dataBus = 0; this.addressBus = 0;
        this.currentPhase = 'idle';
        this.lastInstruction = null;
        this.outputBuffer = [];
    }

    loadProgram(machineCode, startAddr = 0) {
        this.reset();
        for (let i = 0; i < machineCode.length && (startAddr + i) < 256; i++) {
            this.memory[startAddr + i] = machineCode[i];
        }
    }

    readMemory(addr) {
        addr = addr & 0xFF;
        this.MAR = addr; this.addressBus = addr;
        this.dataBus = this.memory[addr];
        return this.memory[addr];
    }

    writeMemory(addr, val) {
        addr = addr & 0xFF; val = val & 0xFF;
        this.MAR = addr; this.addressBus = addr;
        this.dataBus = val; this.memory[addr] = val;
    }

    getRegVal(regCode) {
        const map = { 0: 'A', 1: 'B', 2: 'C', 3: 'D' };
        return this.registers[map[regCode]] ?? 0;
    }

    setRegVal(regCode, val) {
        const map = { 0: 'A', 1: 'B', 2: 'C', 3: 'D' };
        if (map[regCode] !== undefined) this.registers[map[regCode]] = val & 0xFF;
    }

    regName(code) { return ['A','B','C','D'][code] || '?'; }

    updateFlags(result, a, b, isSubtract) {
        const r = result & 0xFF;
        this.flags.Z = r === 0;
        this.flags.S = (r & 0x80) !== 0;
        this.flags.C = isSubtract ? (a < (b & 0xFF)) : (result > 0xFF);
        this.flags.O = isSubtract
            ? (((a ^ b) & 0x80) !== 0 && ((a ^ r) & 0x80) !== 0)
            : (((~(a ^ b)) & (a ^ r) & 0x80) !== 0);
    }

    pushStack(val) {
        this.writeMemory(this.SP, val & 0xFF);
        this.SP = (this.SP - 1) & 0xFF;
    }

    popStack() {
        this.SP = (this.SP + 1) & 0xFF;
        return this.readMemory(this.SP);
    }

    // FETCH → DECODE → EXECUTE
    step() {
        if (this.halted) return null;

        // FETCH
        this.currentPhase = 'fetch';
        const instrAddr = this.PC;
        const opcode = this.readMemory(this.PC);
        this.IR = opcode;
        this.PC = (this.PC + 1) & 0xFF;
        this.clockCycles++;

        // DECODE
        this.currentPhase = 'decode';
        const instr = this.decodeOpcode(opcode);

        // Read operands
        let operand = null;
        if (instr.needsByte) {
            operand = this.readMemory(this.PC);
            this.PC = (this.PC + 1) & 0xFF;
        }

        // EXECUTE
        this.currentPhase = 'execute';
        const result = this.execute(instr, operand, instrAddr);
        this.clockCycles++;

        this.lastInstruction = { ...instr, operand, addr: instrAddr, result };
        this.currentPhase = 'idle';
        return this.lastInstruction;
    }

    decodeOpcode(op) {
        const OPCODES = {
            0x00: { name: 'NOP', desc: 'No operation', needsByte: false },
            0x01: { name: 'MOV_RI', desc: 'MOV Rd, imm', needsByte: true, reg: (op) => (op >> 0) & 0 },
            0xFF: { name: 'HLT', desc: 'Halt CPU', needsByte: false },
        };

        // MOV Rd, imm — 0x10-0x13
        if (op >= 0x10 && op <= 0x13) return { name: 'MOV_RI', desc: `MOV ${this.regName(op-0x10)}, imm`, needsByte: true, rd: op - 0x10 };
        // MOV Rd, Rs — 0x14-0x17 (Rd=A, Rs=A..D), extend for all combos
        if (op >= 0x14 && op <= 0x1F) {
            const rd = (op - 0x14) >> 2; const rs = (op - 0x14) & 0x03;
            return { name: 'MOV_RR', desc: `MOV ${this.regName(rd)}, ${this.regName(rs)}`, needsByte: false, rd, rs };
        }
        // ADD Rd, Rs — 0x20-0x23
        if (op >= 0x20 && op <= 0x23) return { name: 'ADD_RR', desc: `ADD A, ${this.regName(op-0x20)}`, needsByte: false, rs: op-0x20 };
        // ADD A, imm
        if (op === 0x24) return { name: 'ADD_RI', desc: 'ADD A, imm', needsByte: true };
        // SUB Rd, Rs — 0x28-0x2B
        if (op >= 0x28 && op <= 0x2B) return { name: 'SUB_RR', desc: `SUB A, ${this.regName(op-0x28)}`, needsByte: false, rs: op-0x28 };
        // SUB A, imm
        if (op === 0x2C) return { name: 'SUB_RI', desc: 'SUB A, imm', needsByte: true };
        // AND
        if (op >= 0x30 && op <= 0x33) return { name: 'AND_RR', desc: `AND A, ${this.regName(op-0x30)}`, needsByte: false, rs: op-0x30 };
        if (op === 0x34) return { name: 'AND_RI', desc: 'AND A, imm', needsByte: true };
        // OR
        if (op >= 0x38 && op <= 0x3B) return { name: 'OR_RR', desc: `OR A, ${this.regName(op-0x38)}`, needsByte: false, rs: op-0x38 };
        if (op === 0x3C) return { name: 'OR_RI', desc: 'OR A, imm', needsByte: true };
        // XOR
        if (op >= 0x40 && op <= 0x43) return { name: 'XOR_RR', desc: `XOR A, ${this.regName(op-0x40)}`, needsByte: false, rs: op-0x40 };
        if (op === 0x44) return { name: 'XOR_RI', desc: 'XOR A, imm', needsByte: true };
        // NOT A
        if (op === 0x48) return { name: 'NOT', desc: 'NOT A', needsByte: false };
        // SHL A, SHR A
        if (op === 0x49) return { name: 'SHL', desc: 'SHL A', needsByte: false };
        if (op === 0x4A) return { name: 'SHR', desc: 'SHR A', needsByte: false };
        // INC, DEC
        if (op >= 0x50 && op <= 0x53) return { name: 'INC', desc: `INC ${this.regName(op-0x50)}`, needsByte: false, rd: op-0x50 };
        if (op >= 0x54 && op <= 0x57) return { name: 'DEC', desc: `DEC ${this.regName(op-0x54)}`, needsByte: false, rd: op-0x54 };
        // CMP
        if (op >= 0x58 && op <= 0x5B) return { name: 'CMP_RR', desc: `CMP A, ${this.regName(op-0x58)}`, needsByte: false, rs: op-0x58 };
        if (op === 0x5C) return { name: 'CMP_RI', desc: 'CMP A, imm', needsByte: true };
        // LOAD / STORE
        if (op >= 0x60 && op <= 0x63) return { name: 'LOAD', desc: `LOAD ${this.regName(op-0x60)}, [addr]`, needsByte: true, rd: op-0x60 };
        if (op >= 0x64 && op <= 0x67) return { name: 'STORE', desc: `STORE [addr], ${this.regName(op-0x64)}`, needsByte: true, rs: op-0x64 };
        // JMP, JZ, JNZ, JC, JNC
        if (op === 0x70) return { name: 'JMP', desc: 'JMP addr', needsByte: true };
        if (op === 0x71) return { name: 'JZ', desc: 'JZ addr', needsByte: true };
        if (op === 0x72) return { name: 'JNZ', desc: 'JNZ addr', needsByte: true };
        if (op === 0x73) return { name: 'JC', desc: 'JC addr', needsByte: true };
        if (op === 0x74) return { name: 'JNC', desc: 'JNC addr', needsByte: true };
        if (op === 0x75) return { name: 'JS', desc: 'JS addr', needsByte: true };
        if (op === 0x76) return { name: 'JNS', desc: 'JNS addr', needsByte: true };
        // CALL / RET
        if (op === 0x80) return { name: 'CALL', desc: 'CALL addr', needsByte: true };
        if (op === 0x81) return { name: 'RET', desc: 'RET', needsByte: false };
        // PUSH / POP
        if (op >= 0x88 && op <= 0x8B) return { name: 'PUSH', desc: `PUSH ${this.regName(op-0x88)}`, needsByte: false, rs: op-0x88 };
        if (op >= 0x8C && op <= 0x8F) return { name: 'POP', desc: `POP ${this.regName(op-0x8C)}`, needsByte: false, rd: op-0x8C };
        // OUT
        if (op === 0xF0) return { name: 'OUT_R', desc: 'OUT A', needsByte: false };
        if (op === 0xF1) return { name: 'OUT_I', desc: 'OUT imm', needsByte: true };
        // IN
        if (op === 0xF2) return { name: 'IN', desc: 'IN A', needsByte: false };
        // HLT
        if (op === 0xFF) return { name: 'HLT', desc: 'Halt', needsByte: false };
        // NOP / unknown
        return { name: 'NOP', desc: 'NOP', needsByte: false };
    }

    execute(instr, operand, addr) {
        let a, b, result;
        switch (instr.name) {
            case 'NOP': break;

            case 'MOV_RI': this.setRegVal(instr.rd, operand); break;
            case 'MOV_RR': this.setRegVal(instr.rd, this.getRegVal(instr.rs)); break;

            case 'ADD_RR':
                a = this.registers.A; b = this.getRegVal(instr.rs);
                result = a + b; this.updateFlags(result, a, b, false);
                this.registers.A = result & 0xFF;
                return { aluOp: 'ADD', in1: a, in2: b, out: result & 0xFF };
            case 'ADD_RI':
                a = this.registers.A; b = operand;
                result = a + b; this.updateFlags(result, a, b, false);
                this.registers.A = result & 0xFF;
                return { aluOp: 'ADD', in1: a, in2: b, out: result & 0xFF };

            case 'SUB_RR':
                a = this.registers.A; b = this.getRegVal(instr.rs);
                result = a - b; this.updateFlags(result, a, b, true);
                this.registers.A = result & 0xFF;
                return { aluOp: 'SUB', in1: a, in2: b, out: (result & 0xFF) };
            case 'SUB_RI':
                a = this.registers.A; b = operand;
                result = a - b; this.updateFlags(result, a, b, true);
                this.registers.A = result & 0xFF;
                return { aluOp: 'SUB', in1: a, in2: b, out: (result & 0xFF) };

            case 'AND_RR':
                a = this.registers.A; b = this.getRegVal(instr.rs);
                result = a & b; this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'AND', in1: a, in2: b, out: result };
            case 'AND_RI':
                a = this.registers.A; b = operand;
                result = a & b; this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'AND', in1: a, in2: b, out: result };

            case 'OR_RR':
                a = this.registers.A; b = this.getRegVal(instr.rs);
                result = a | b; this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'OR', in1: a, in2: b, out: result };
            case 'OR_RI':
                a = this.registers.A; b = operand;
                result = a | b; this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'OR', in1: a, in2: b, out: result };

            case 'XOR_RR':
                a = this.registers.A; b = this.getRegVal(instr.rs);
                result = a ^ b; this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'XOR', in1: a, in2: b, out: result };
            case 'XOR_RI':
                a = this.registers.A; b = operand;
                result = a ^ b; this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'XOR', in1: a, in2: b, out: result };

            case 'NOT':
                a = this.registers.A; result = (~a) & 0xFF;
                this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'NOT', in1: a, in2: 0, out: result };

            case 'SHL':
                a = this.registers.A; this.flags.C = (a & 0x80) !== 0;
                result = (a << 1) & 0xFF; this.flags.Z = result === 0; this.flags.S = (result & 0x80) !== 0;
                this.registers.A = result;
                return { aluOp: 'SHL', in1: a, in2: 0, out: result };
            case 'SHR':
                a = this.registers.A; this.flags.C = (a & 0x01) !== 0;
                result = (a >> 1) & 0xFF; this.flags.Z = result === 0; this.flags.S = false;
                this.registers.A = result;
                return { aluOp: 'SHR', in1: a, in2: 0, out: result };

            case 'INC':
                a = this.getRegVal(instr.rd); result = a + 1;
                this.updateFlags(result, a, 1, false);
                this.setRegVal(instr.rd, result & 0xFF);
                return { aluOp: 'INC', in1: a, in2: 1, out: result & 0xFF };
            case 'DEC':
                a = this.getRegVal(instr.rd); result = a - 1;
                this.updateFlags(result, a, 1, true);
                this.setRegVal(instr.rd, result & 0xFF);
                return { aluOp: 'DEC', in1: a, in2: 1, out: result & 0xFF };

            case 'CMP_RR':
                a = this.registers.A; b = this.getRegVal(instr.rs);
                result = a - b; this.updateFlags(result, a, b, true);
                return { aluOp: 'CMP', in1: a, in2: b, out: result & 0xFF };
            case 'CMP_RI':
                a = this.registers.A; b = operand;
                result = a - b; this.updateFlags(result, a, b, true);
                return { aluOp: 'CMP', in1: a, in2: b, out: result & 0xFF };

            case 'LOAD':
                this.setRegVal(instr.rd, this.readMemory(operand));
                break;
            case 'STORE':
                this.writeMemory(operand, this.getRegVal(instr.rs));
                break;

            case 'JMP': this.PC = operand; break;
            case 'JZ':  if (this.flags.Z) this.PC = operand; break;
            case 'JNZ': if (!this.flags.Z) this.PC = operand; break;
            case 'JC':  if (this.flags.C) this.PC = operand; break;
            case 'JNC': if (!this.flags.C) this.PC = operand; break;
            case 'JS':  if (this.flags.S) this.PC = operand; break;
            case 'JNS': if (!this.flags.S) this.PC = operand; break;

            case 'CALL':
                this.pushStack(this.PC);
                this.PC = operand;
                break;
            case 'RET':
                this.PC = this.popStack();
                break;

            case 'PUSH': this.pushStack(this.getRegVal(instr.rs)); break;
            case 'POP': this.setRegVal(instr.rd, this.popStack()); break;

            case 'OUT_R':
                this.outputBuffer.push(this.registers.A);
                break;
            case 'OUT_I':
                this.outputBuffer.push(operand);
                break;
            case 'IN':
                this.registers.A = 0; // simulated input
                break;

            case 'HLT':
                this.halted = true;
                break;
        }
        return null;
    }

    getState() {
        return {
            registers: { ...this.registers },
            PC: this.PC, SP: this.SP, IR: this.IR, MAR: this.MAR,
            flags: { ...this.flags },
            halted: this.halted,
            clockCycles: this.clockCycles,
            dataBus: this.dataBus,
            addressBus: this.addressBus,
            currentPhase: this.currentPhase,
            lastInstruction: this.lastInstruction,
        };
    }
}

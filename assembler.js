// ═══════════ ASSEMBLER — Translates assembly to machine code ═══════════
class Assembler {
    constructor() {
        this.regMap = { 'A': 0, 'B': 1, 'C': 2, 'D': 3 };
        this.errors = [];
        this.labels = {};
        this.buildOpcodeTable();
    }

    buildOpcodeTable() {
        this.mnemonics = {
            'NOP':  { type: 'none', base: 0x00 },
            'HLT':  { type: 'none', base: 0xFF },
            'MOV':  { type: 'mov' },
            'ADD':  { type: 'alu', regBase: 0x20, immOp: 0x24 },
            'SUB':  { type: 'alu', regBase: 0x28, immOp: 0x2C },
            'AND':  { type: 'alu', regBase: 0x30, immOp: 0x34 },
            'OR':   { type: 'alu', regBase: 0x38, immOp: 0x3C },
            'XOR':  { type: 'alu', regBase: 0x40, immOp: 0x44 },
            'NOT':  { type: 'none', base: 0x48 },
            'SHL':  { type: 'none', base: 0x49 },
            'SHR':  { type: 'none', base: 0x4A },
            'INC':  { type: 'singlereg', base: 0x50 },
            'DEC':  { type: 'singlereg', base: 0x54 },
            'CMP':  { type: 'alu', regBase: 0x58, immOp: 0x5C },
            'LOAD': { type: 'loadstore', base: 0x60 },
            'STORE':{ type: 'store', base: 0x64 },
            'JMP':  { type: 'jump', base: 0x70 },
            'JZ':   { type: 'jump', base: 0x71 },
            'JNZ':  { type: 'jump', base: 0x72 },
            'JC':   { type: 'jump', base: 0x73 },
            'JNC':  { type: 'jump', base: 0x74 },
            'JS':   { type: 'jump', base: 0x75 },
            'JNS':  { type: 'jump', base: 0x76 },
            'CALL': { type: 'jump', base: 0x80 },
            'RET':  { type: 'none', base: 0x81 },
            'PUSH': { type: 'singlereg', base: 0x88 },
            'POP':  { type: 'singlereg', base: 0x8C },
            'OUT':  { type: 'out' },
            'IN':   { type: 'none', base: 0xF2 },
        };
    }

    parseImmediate(token) {
        if (!token) return NaN;
        token = token.trim();
        // Label reference
        if (this.labels[token] !== undefined) return this.labels[token];
        // Hex: 0x.., ..h
        if (token.startsWith('0x') || token.startsWith('0X')) return parseInt(token, 16);
        if (token.endsWith('h') || token.endsWith('H')) return parseInt(token.slice(0, -1), 16);
        // Binary: 0b.., ..b
        if (token.startsWith('0b') || token.startsWith('0B')) return parseInt(token.slice(2), 2);
        if (token.endsWith('b') || token.endsWith('B')) return parseInt(token.slice(0, -1), 2);
        // Decimal
        return parseInt(token, 10);
    }

    isRegister(token) {
        return token && this.regMap[token.toUpperCase()] !== undefined;
    }

    assemble(source) {
        this.errors = [];
        this.labels = {};
        const lines = source.split('\n');

        // Pass 1: collect labels and calculate addresses
        let addr = 0;
        const parsed = [];
        for (let i = 0; i < lines.length; i++) {
            let line = lines[i].trim();
            // Remove comments
            const commentIdx = line.indexOf(';');
            if (commentIdx >= 0) line = line.substring(0, commentIdx).trim();
            if (!line) { parsed.push(null); continue; }

            // Check for label (ends with :)
            if (line.endsWith(':')) {
                const labelName = line.slice(0, -1).trim().toUpperCase();
                this.labels[labelName] = addr;
                parsed.push(null);
                continue;
            }
            // Label on same line as instruction
            const colonIdx = line.indexOf(':');
            if (colonIdx > 0 && !line.startsWith('[')) {
                const labelName = line.substring(0, colonIdx).trim().toUpperCase();
                this.labels[labelName] = addr;
                line = line.substring(colonIdx + 1).trim();
                if (!line) { parsed.push(null); continue; }
            }

            // Parse mnemonic and operands
            const parts = line.split(/[\s,]+/).filter(p => p);
            const mnemonic = parts[0].toUpperCase();
            const operands = parts.slice(1).map(o => o.replace(/,/g, '').trim());

            const info = this.mnemonics[mnemonic];
            if (!info) {
                this.errors.push({ line: i + 1, msg: `Unknown instruction: ${mnemonic}` });
                parsed.push(null);
                continue;
            }

            // Estimate size
            let size = 1;
            if (info.type === 'jump' || info.type === 'loadstore' || info.type === 'store') size = 2;
            else if (info.type === 'mov') {
                if (operands.length >= 2 && !this.isRegister(operands[1])) size = 2;
            }
            else if (info.type === 'alu') {
                if (operands.length >= 2 && !this.isRegister(operands[1])) size = 2;
            }
            else if (info.type === 'out') {
                if (operands.length >= 1 && !this.isRegister(operands[0])) size = 2;
            }

            parsed.push({ line: i + 1, mnemonic, operands, info, addr });
            addr += size;
        }

        // Pass 2: generate machine code
        const machineCode = [];
        const sourceMap = []; // maps machine code addr to source line

        for (const entry of parsed) {
            if (!entry) continue;
            const { line, mnemonic, operands, info } = entry;
            const baseAddr = machineCode.length;

            try {
                switch (info.type) {
                    case 'none':
                        machineCode.push(info.base);
                        sourceMap.push(line);
                        break;

                    case 'mov': {
                        const rd = this.regMap[operands[0]?.toUpperCase()];
                        if (rd === undefined) { this.errors.push({ line, msg: `Invalid register: ${operands[0]}` }); break; }
                        if (this.isRegister(operands[1])) {
                            const rs = this.regMap[operands[1].toUpperCase()];
                            machineCode.push(0x14 + (rd << 2) + rs);
                            sourceMap.push(line);
                        } else {
                            const imm = this.parseImmediate(operands[1]);
                            if (isNaN(imm)) { this.errors.push({ line, msg: `Invalid immediate: ${operands[1]}` }); break; }
                            machineCode.push(0x10 + rd);
                            machineCode.push(imm & 0xFF);
                            sourceMap.push(line); sourceMap.push(line);
                        }
                        break;
                    }

                    case 'alu': {
                        if (operands.length < 2) { this.errors.push({ line, msg: `${mnemonic} requires 2 operands` }); break; }
                        if (this.isRegister(operands[1])) {
                            const rs = this.regMap[operands[1].toUpperCase()];
                            machineCode.push(info.regBase + rs);
                            sourceMap.push(line);
                        } else {
                            const imm = this.parseImmediate(operands[1]);
                            if (isNaN(imm)) { this.errors.push({ line, msg: `Invalid immediate: ${operands[1]}` }); break; }
                            machineCode.push(info.immOp);
                            machineCode.push(imm & 0xFF);
                            sourceMap.push(line); sourceMap.push(line);
                        }
                        break;
                    }

                    case 'singlereg': {
                        const rd = this.regMap[operands[0]?.toUpperCase()];
                        if (rd === undefined) { this.errors.push({ line, msg: `Invalid register: ${operands[0]}` }); break; }
                        machineCode.push(info.base + rd);
                        sourceMap.push(line);
                        break;
                    }

                    case 'loadstore': {
                        const rd = this.regMap[operands[0]?.toUpperCase()];
                        if (rd === undefined) { this.errors.push({ line, msg: `Invalid register: ${operands[0]}` }); break; }
                        let addrStr = operands[1] || '';
                        addrStr = addrStr.replace(/[\[\]]/g, '');
                        const memAddr = this.parseImmediate(addrStr);
                        if (isNaN(memAddr)) { this.errors.push({ line, msg: `Invalid address: ${operands[1]}` }); break; }
                        machineCode.push(info.base + rd);
                        machineCode.push(memAddr & 0xFF);
                        sourceMap.push(line); sourceMap.push(line);
                        break;
                    }

                    case 'store': {
                        let addrStr = (operands[0] || '').replace(/[\[\]]/g, '');
                        const memAddr = this.parseImmediate(addrStr);
                        const rs = this.regMap[operands[1]?.toUpperCase()];
                        if (isNaN(memAddr)) { this.errors.push({ line, msg: `Invalid address: ${operands[0]}` }); break; }
                        if (rs === undefined) { this.errors.push({ line, msg: `Invalid register: ${operands[1]}` }); break; }
                        machineCode.push(info.base + rs);
                        machineCode.push(memAddr & 0xFF);
                        sourceMap.push(line); sourceMap.push(line);
                        break;
                    }

                    case 'jump': {
                        const target = this.parseImmediate(operands[0]);
                        if (isNaN(target)) { this.errors.push({ line, msg: `Invalid jump target: ${operands[0]}` }); break; }
                        machineCode.push(info.base);
                        machineCode.push(target & 0xFF);
                        sourceMap.push(line); sourceMap.push(line);
                        break;
                    }

                    case 'out': {
                        if (operands.length === 0 || this.isRegister(operands[0])) {
                            machineCode.push(0xF0);
                            sourceMap.push(line);
                        } else {
                            const imm = this.parseImmediate(operands[0]);
                            if (isNaN(imm)) { this.errors.push({ line, msg: `Invalid operand: ${operands[0]}` }); break; }
                            machineCode.push(0xF1);
                            machineCode.push(imm & 0xFF);
                            sourceMap.push(line); sourceMap.push(line);
                        }
                        break;
                    }
                }
            } catch (e) {
                this.errors.push({ line, msg: e.message });
            }
        }

        return { machineCode, sourceMap, errors: this.errors, labels: { ...this.labels } };
    }
}

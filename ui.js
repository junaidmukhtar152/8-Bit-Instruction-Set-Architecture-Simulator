// ═══════════ UI HELPER MODULE ═══════════
class UI {
    static hex(val, pad = 2) { return (val & 0xFF).toString(16).toUpperCase().padStart(pad, '0'); }
    static bin(val) { return (val & 0xFF).toString(2).padStart(8, '0'); }

    static toast(msg, type = 'info') {
        const c = document.getElementById('toastContainer');
        const t = document.createElement('div');
        t.className = `toast ${type}`;
        t.textContent = msg;
        c.appendChild(t);
        setTimeout(() => t.remove(), 3000);
    }

    static setRunningState(isRunning) {
        document.body.classList.toggle('is-running', Boolean(isRunning));
    }

    static playCycleBurst() {
        const phases = ['fetch', 'decode', 'execute'];
        phases.forEach((phase, index) => {
            setTimeout(() => UI.updateCyclePhase(phase), index * 80);
        });
        setTimeout(() => UI.updateCyclePhase('idle'), phases.length * 80 + 80);
    }

    static log(msg, type = '') {
        const con = document.getElementById('outputConsole');
        const d = document.createElement('div');
        d.className = `console-line ${type}`;
        const prefix = type === 'error' ? '✗' : type === 'success' ? '✓' : type === 'warn' ? '⚠' : '▸';
        d.innerHTML = `<span class="console-prefix">${prefix}</span> ${msg}`;
        con.appendChild(d);
        con.scrollTop = con.scrollHeight;
    }

    static updateRegister(name, val) {
        const el = document.getElementById(`reg${name}`);
        const valEl = document.getElementById(`reg${name}Val`);
        const binEl = document.getElementById(`reg${name}Bin`);
        const nextVal = UI.hex(val);
        const changed = valEl && valEl.textContent !== nextVal;
        if (valEl) valEl.textContent = nextVal;
        if (binEl) binEl.textContent = UI.bin(val);
        if (el && changed) { el.classList.add('highlight'); setTimeout(() => el.classList.remove('highlight'), 420); }
    }

    static updateSpecialReg(name, val) {
        const valEl = document.getElementById(`reg${name}Val`);
        const el = document.getElementById(`reg${name}`);
        const nextVal = UI.hex(val);
        const changed = valEl && valEl.textContent !== nextVal;
        if (valEl) valEl.textContent = nextVal;
        if (el && changed) { el.classList.add('highlight'); setTimeout(() => el.classList.remove('highlight'), 420); }
    }

    static updateFlags(flags) {
        ['Z', 'C', 'S', 'O'].forEach(f => {
            const el = document.getElementById(`flag${f}`);
            if (el) el.classList.toggle('active', flags[f]);
        });
    }

    static updateALU(aluOp, in1, in2, out) {
        document.getElementById('aluOperation').textContent = aluOp || '—';
        document.getElementById('aluIn1').textContent = UI.hex(in1);
        document.getElementById('aluIn2').textContent = UI.hex(in2);
        document.getElementById('aluOut').textContent = UI.hex(out);
        const box = document.getElementById('aluBox');
        box.classList.add('active');
        setTimeout(() => box.classList.remove('active'), 500);
    }

    static updateBus(dataBus, addressBus) {
        for (let i = 0; i < 8; i++) {
            const db = document.getElementById(`dbus${i}`);
            const ab = document.getElementById(`abus${i}`);
            const dBit = (dataBus >> i) & 1;
            const aBit = (addressBus >> i) & 1;
            if (db) { db.textContent = dBit; db.classList.toggle('active', dBit === 1); }
            if (ab) { ab.textContent = aBit; ab.classList.toggle('active', aBit === 1); }
        }
        document.getElementById('dbusHex').textContent = '0x' + UI.hex(dataBus);
        document.getElementById('abusHex').textContent = '0x' + UI.hex(addressBus);
    }

    static updateCyclePhase(phase) {
        ['Fetch', 'Decode', 'Execute'].forEach(p => {
            const el = document.getElementById(`cycle${p}`);
            if (el) el.classList.toggle('active', p.toLowerCase() === phase);
        });
    }

    static updateInstruction(instr) {
        if (!instr) {
            document.getElementById('instrAddr').textContent = '—';
            document.getElementById('instrOpcode').textContent = '—';
            document.getElementById('instrMnemonic').textContent = 'No instruction';
            document.getElementById('instrDescription').textContent = '';
            return;
        }
        document.getElementById('instrAddr').textContent = '0x' + UI.hex(instr.addr);
        document.getElementById('instrOpcode').textContent = '0x' + UI.hex(instr.IR || 0);
        document.getElementById('instrMnemonic').textContent = instr.desc || instr.name;
        document.getElementById('instrDescription').textContent = instr.description || '';
        const display = document.getElementById('instructionDisplay');
        display.classList.remove('flash');
        void display.offsetWidth;
        display.classList.add('flash');
    }

    static buildMemoryGrid(memory, format, pcAddr) {
        const grid = document.getElementById('memoryGrid');
        grid.innerHTML = '';
        for (let row = 0; row < 16; row++) {
            const rowEl = document.createElement('div');
            rowEl.className = 'memory-row';
            const addrEl = document.createElement('span');
            addrEl.className = 'mem-addr';
            addrEl.textContent = UI.hex(row * 16);
            rowEl.appendChild(addrEl);

            for (let col = 0; col < 16; col++) {
                const addr = row * 16 + col;
                const val = memory[addr];
                const cell = document.createElement('span');
                cell.className = 'mem-cell';
                cell.dataset.addr = addr;
                if (val !== 0) cell.classList.add('nonzero');
                if (addr === pcAddr) cell.classList.add('pc-highlight');

                if (format === 'hex') cell.textContent = UI.hex(val);
                else if (format === 'dec') cell.textContent = val.toString();
                else cell.textContent = UI.bin(val).slice(4); // show lower nibble for space
                
                cell.title = `Addr: 0x${UI.hex(addr)} = ${val} (0b${UI.bin(val)})`;
                rowEl.appendChild(cell);
            }
            grid.appendChild(rowEl);
        }
    }

    static updateMemoryCell(addr, val, format, isPC) {
        const cell = document.querySelector(`.mem-cell[data-addr="${addr}"]`);
        if (!cell) return;
        cell.classList.toggle('nonzero', val !== 0);
        if (format === 'hex') cell.textContent = UI.hex(val);
        else if (format === 'dec') cell.textContent = val.toString();
        else cell.textContent = UI.bin(val).slice(4);
        cell.title = `Addr: 0x${UI.hex(addr)} = ${val} (0b${UI.bin(val)})`;
        if (isPC) cell.classList.add('pc-highlight');
        else cell.classList.remove('pc-highlight');
    }

    static updateStack(memory, sp) {
        const view = document.getElementById('stackView');
        if (sp >= 0xFF) {
            view.innerHTML = '<div class="stack-empty">Stack is empty</div>';
            return;
        }
        view.innerHTML = '';
        for (let addr = sp + 1; addr <= 0xFF; addr++) {
            const entry = document.createElement('div');
            entry.className = 'stack-entry';
            if (addr === sp + 1) entry.classList.add('top');
            entry.innerHTML = `<span class="stack-addr">0x${UI.hex(addr)}</span><span class="stack-val">0x${UI.hex(memory[addr])}</span>`;
            view.appendChild(entry);
        }
    }

    static buildISAReference() {
        const ref = document.getElementById('isaReference');
        const groups = [
            { title: 'Data Movement', entries: [
                ['MOV Rd, imm', '10-13', 'Load immediate into register'],
                ['MOV Rd, Rs', '14-1F', 'Copy register to register'],
                ['LOAD Rd, [addr]', '60-63', 'Load from memory address'],
                ['STORE [addr], Rs', '64-67', 'Store register to memory'],
            ]},
            { title: 'Arithmetic', entries: [
                ['ADD A, Rs', '20-23', 'Add register to A'],
                ['ADD A, imm', '24', 'Add immediate to A'],
                ['SUB A, Rs', '28-2B', 'Subtract register from A'],
                ['SUB A, imm', '2C', 'Subtract immediate from A'],
                ['INC Rd', '50-53', 'Increment register'],
                ['DEC Rd', '54-57', 'Decrement register'],
                ['CMP A, Rs', '58-5B', 'Compare A with register'],
                ['CMP A, imm', '5C', 'Compare A with immediate'],
            ]},
            { title: 'Logic', entries: [
                ['AND A, Rs', '30-33', 'Bitwise AND'], ['OR A, Rs', '38-3B', 'Bitwise OR'],
                ['XOR A, Rs', '40-43', 'Bitwise XOR'], ['NOT A', '48', 'Bitwise NOT'],
                ['SHL A', '49', 'Shift left'], ['SHR A', '4A', 'Shift right'],
            ]},
            { title: 'Control Flow', entries: [
                ['JMP addr', '70', 'Unconditional jump'], ['JZ addr', '71', 'Jump if zero'],
                ['JNZ addr', '72', 'Jump if not zero'], ['JC addr', '73', 'Jump if carry'],
                ['JNC addr', '74', 'Jump if no carry'], ['CALL addr', '80', 'Call subroutine'],
                ['RET', '81', 'Return from subroutine'],
            ]},
            { title: 'Stack', entries: [
                ['PUSH Rs', '88-8B', 'Push register onto stack'],
                ['POP Rd', '8C-8F', 'Pop stack into register'],
            ]},
            { title: 'I/O & Control', entries: [
                ['OUT A', 'F0', 'Output A value'], ['OUT imm', 'F1', 'Output immediate'],
                ['IN A', 'F2', 'Input to A'], ['NOP', '00', 'No operation'],
                ['HLT', 'FF', 'Halt CPU'],
            ]},
        ];
        ref.innerHTML = groups.map(g => `
            <div class="isa-group">
                <div class="isa-group-title">${g.title}</div>
                ${g.entries.map(e => `<div class="isa-entry"><span class="isa-mnemonic">${e[0]}</span><span class="isa-opcode">${e[1]}</span><span class="isa-desc">${e[2]}</span></div>`).join('')}
            </div>
        `).join('');
    }

    static updateLineNumbers(text) {
        const lines = text.split('\n').length;
        const ln = document.getElementById('lineNumbers');
        let html = '';
        for (let i = 1; i <= Math.max(lines, 20); i++) html += i + '\n';
        ln.textContent = html;
        document.getElementById('editorLineCount').textContent = `Lines: ${lines}`;
    }
}

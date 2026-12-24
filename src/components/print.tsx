'use client';
import { Printer } from 'lucide-react';
export const PrintButton = () => <button className="btn primary" onClick={() => window.print()}><Printer size={16} />Vytisknout</button>;

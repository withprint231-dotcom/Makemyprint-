/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { auth, googleProvider } from './firebase';
import { 
  onAuthStateChanged, 
  signInWithPhoneNumber, 
  RecaptchaVerifier, 
  signOut,
  ConfirmationResult,
  User as FirebaseUser,
  signInWithPopup
} from 'firebase/auth';
import { 
  Printer, 
  FileText, 
  Layers, 
  Calculator, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  Mail, 
  Phone, 
  MapPin,
  ChevronRight,
  Plus,
  Minus,
  Upload,
  File,
  X,
  User,
  LogOut,
  Lock,
  MoreVertical,
  Home,
  Sparkles,
  Send,
  Bot,
  Loader2,
  CreditCard,
  QrCode,
  Gift,
  Star,
  Truck,
  MessageSquare
} from 'lucide-react';

// Pricing Constants (MRP)
const RATES = {
  BW_SINGLE: 2,
  BW_DOUBLE: 3,
  COLOUR_SINGLE: 10,
  COLOUR_DOUBLE: 15,
  THERMAL_BINDING: 39
};

export default function App() {
  const [pages, setPages] = useState(1);
  const [copies, setCopies] = useState(1);
  const [printType, setPrintType] = useState<'BW' | 'COLOUR'>('BW');
  const [isDoubleSided, setIsDoubleSided] = useState(false);
  const [needsBinding, setNeedsBinding] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [colorPagesInput, setColorPagesInput] = useState('');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [bindingInstructions, setBindingInstructions] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [aiMessages, setAiMessages] = useState<{role: 'user' | 'model', text: string}[]>([
    { role: 'model', text: "Hi! I'm your Smart Print Assistant. How can I help you with your printing needs today?" }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [loginData, setLoginData] = useState({ phone: '', otp: '' });
  const [otpSent, setOtpSent] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const aiChatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsLoggedIn(!!currentUser);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (aiChatEndRef.current) {
      aiChatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [aiMessages]);

  const handleAiChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim() || isAiLoading) return;

    const userMessage = aiInput.trim();
    setAiInput('');
    setAiMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsAiLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [...aiMessages, { role: 'user', text: userMessage }].map(m => ({
          role: m.role,
          parts: [{ text: m.text }]
        })),
        config: {
          systemInstruction: `You are the Smart Assistant for "Make my print", a professional A4 printing and thermal binding service in Hyderabad. 
          
          STRICT RULE: You ONLY talk about "Make my print" and its services. 
          If a user asks about ANYTHING outside of this website, its services, or printing/binding, you MUST politely state that you don't know about that and can only help with printing services on this website. 
          Example response for off-topic questions: "I'm sorry, I don't know about that. I am here to help you with your printing and binding needs at Make my print. How can I help you with your order today?"

          Our services:
          - A4 B/W: ₹2 (Single), ₹3 (Double)
          - A4 Colour: ₹10 (Single), ₹15 (Double)
          - Thermal Binding: ₹39 per book
          - Location: Hyderabad, The Replus
          - Contact: +91 9392673014, withprint231@gmail.com
          
          Current Order Context:
          - Pages: ${pages}
          - Copies: ${copies}
          - Print Type: ${printType}
          - Double Sided: ${isDoubleSided ? 'Yes' : 'No'}
          - Binding: ${needsBinding ? 'Yes' : 'No'}
          - Total Estimated Price: ₹${stats.totalPrice}
          
          Be helpful, professional, and concise. Help users calculate costs, explain services, and guide them through the upload process.`
        }
      });

      const aiResponse = response.text || "I'm sorry, I couldn't process that. How else can I help?";
      setAiMessages(prev => [...prev, { role: 'model', text: aiResponse }]);
    } catch (error) {
      console.error("AI Error:", error);
      setAiMessages(prev => [...prev, { role: 'model', text: "Sorry, I'm having trouble connecting right now. Please try again later." }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const MOCK_ORDERS = [
    {
      id: "ORD-7281",
      date: "2026-02-15",
      items: "50 Pages B/W, Thermal Binding",
      total: "₹139.00",
      status: "Delivered"
    },
    {
      id: "ORD-6522",
      date: "2026-02-10",
      items: "12 Pages Colour, Single Sided",
      total: "₹120.00",
      status: "Processing"
    },
    {
      id: "ORD-5910",
      date: "2026-01-28",
      items: "100 Pages B/W, Double Sided",
      total: "₹150.00",
      status: "Delivered"
    }
  ];

  const parsePageRanges = (input: string, maxPages: number) => {
    const pages = new Set<number>();
    const parts = input.split(',').map(p => p.trim());
    
    parts.forEach(part => {
      if (part.includes('-')) {
        const [start, end] = part.split('-').map(Number);
        if (!isNaN(start) && !isNaN(end)) {
          for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
            if (i > 0 && i <= maxPages) pages.add(i);
          }
        }
      } else {
        const num = Number(part);
        if (!isNaN(num) && num > 0 && num <= maxPages) {
          pages.add(num);
        }
      }
    });
    return Array.from(pages);
  };

  const colorPagesList = useMemo(() => {
    return parsePageRanges(colorPagesInput, pages);
  }, [colorPagesInput, pages]);

  const stats = useMemo(() => {
    const colorCount = colorPagesList.length;
    const bwCount = Math.max(0, pages - colorCount);
    
    let printCost = 0;
    if (isDoubleSided) {
      printCost = (Math.ceil(colorCount / 2) * RATES.COLOUR_DOUBLE + Math.ceil(bwCount / 2) * RATES.BW_DOUBLE) * copies;
    } else {
      printCost = (colorCount * RATES.COLOUR_SINGLE + bwCount * RATES.BW_SINGLE) * copies;
    }

    const bindingCost = needsBinding ? copies * RATES.THERMAL_BINDING : 0;
    return {
      colorCount,
      bwCount,
      totalPrice: (printCost + bindingCost).toFixed(2)
    };
  }, [pages, copies, colorPagesList, needsBinding, isDoubleSided]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const removeFile = () => {
    setFile(null);
    setIsConfirmed(false);
    setColorPagesInput('');
    setBindingInstructions('');
  };

  const setupRecaptcha = () => {
    if (!(window as any).recaptchaVerifier) {
      try {
        (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
          'size': 'invisible',
          'callback': () => {
            // reCAPTCHA solved, allow signInWithPhoneNumber.
          },
          'expired-callback': () => {
            // Response expired. Ask user to solve reCAPTCHA again.
          }
        });
      } catch (error) {
        console.error("Recaptcha init error:", error);
      }
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!otpSent) {
      try {
        setupRecaptcha();
        const appVerifier = (window as any).recaptchaVerifier;
        const phoneNumber = `+91${loginData.phone}`;
        const result = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
        setConfirmationResult(result);
        setOtpSent(true);
        alert(`OTP sent to ${loginData.phone}`);
      } catch (error: any) {
        console.error("Error sending OTP:", error);
        alert(`Error: ${error.message}`);
        if ((window as any).recaptchaVerifier) {
          (window as any).recaptchaVerifier.clear();
          (window as any).recaptchaVerifier = null;
        }
      }
      return;
    }

    if (confirmationResult) {
      try {
        await confirmationResult.confirm(loginData.otp);
        setShowLoginModal(false);
        setShowLoginPrompt(true);
        setLoginData({ phone: '', otp: '' });
        setOtpSent(false);
        setConfirmationResult(null);
        // Hide prompt after 5 seconds
        setTimeout(() => setShowLoginPrompt(false), 5000);
      } catch (error: any) {
        console.error("Error verifying OTP:", error);
        alert("Invalid OTP. Please try again.");
      }
    }
  };

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setShowLoginModal(false);
      setShowLoginPrompt(true);
      setTimeout(() => setShowLoginPrompt(false), 5000);
    } catch (error: any) {
      console.error("Error with Google Login:", error);
      alert(`Google Login Error: ${error.message}`);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const WhatsAppIcon = ({ className }: { className?: string }) => (
    <svg 
      viewBox="0 0 24 24" 
      className={className} 
      fill="currentColor" 
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.414 0 .004 5.412.001 12.048c0 2.123.554 4.197 1.608 6.037L0 24l6.135-1.61a11.83 11.83 0 005.911 1.569h.005c6.636 0 12.048-5.412 12.052-12.048a11.82 11.82 0 00-3.526-8.511z"/>
    </svg>
  );

  return (
    <div className="min-h-screen font-sans">
      {/* Announcement Bar */}
      <div className="bg-zinc-900 text-white py-4 px-4 text-center border-b border-zinc-800">
        <motion.p 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-lg md:text-2xl font-black tracking-tighter uppercase italic"
        >
          Today ordering means you can get your order tomorrow
        </motion.p>
      </div>

      {/* Navigation */}
      <nav className="sticky top-0 z-50 glass border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="bg-zinc-900 p-2 rounded-lg">
                <Printer className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight">Make my print</span>
            </div>
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-600 mr-4">
                <a href="#services" className="hover:text-zinc-900 transition-colors">Services</a>
                <a href="#calculator" className="hover:text-zinc-900 transition-colors">Pricing</a>
                <a href="#delivery" className="hover:text-zinc-900 transition-colors">Delivery</a>
                <a href="#reviews" className="hover:text-zinc-900 transition-colors">Reviews</a>
                <a href="#contact" className="hover:text-zinc-900 transition-colors">Contact</a>
              </div>
              
              {isLoggedIn ? (
                <div className="flex items-center gap-2 sm:gap-4 relative">
                  <AnimatePresence>
                    {showLoginPrompt && (
                      <motion.div 
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0 }}
                        className="absolute right-full mr-4 whitespace-nowrap bg-zinc-900 text-white text-[10px] py-1.5 px-3 rounded-lg shadow-xl hidden sm:block"
                      >
                        Access your account options by clicking the three dots menu.
                        <div className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-zinc-900 rotate-45" />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="flex items-center gap-2 bg-zinc-900 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-full text-white shadow-lg shadow-zinc-900/20">
                    <User className="w-3.5 h-3.5 sm:w-4 h-4" />
                    <span className="text-[10px] sm:text-xs font-bold">Account</span>
                  </div>

                  <div className="relative">
                    <button 
                      onClick={() => {
                        setShowAccountMenu(!showAccountMenu);
                        setShowLoginPrompt(false);
                      }}
                      className={`p-1.5 sm:p-2 rounded-full transition-all ${showAccountMenu ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'}`}
                      aria-label="Account Menu"
                    >
                      <MoreVertical className="w-4 h-4 sm:w-5 h-5" />
                    </button>

                    <AnimatePresence>
                      {showAccountMenu && (
                        <>
                          <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowAccountMenu(false)}
                            className="fixed inset-0 z-[-1]"
                          />
                          <motion.div 
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-2xl border border-zinc-100 py-2 z-50 overflow-hidden"
                          >
                            <button 
                              onClick={() => {
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                                setShowAccountMenu(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 transition-colors"
                            >
                              <Home className="w-4 h-4" />
                              <span>Home</span>
                            </button>
                            <button 
                              onClick={() => {
                                setShowOrdersModal(true);
                                setShowAccountMenu(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 transition-colors"
                            >
                              <FileText className="w-4 h-4" />
                              <span>Order History</span>
                            </button>
                            <div className="h-px bg-zinc-100 my-1" />
                            <button 
                              onClick={() => {
                                handleLogout();
                                setShowAccountMenu(false);
                              }}
                              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-500 hover:bg-red-50 transition-colors"
                            >
                              <LogOut className="w-4 h-4" />
                              <span>Logout</span>
                            </button>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              ) : (
                <button 
                  onClick={() => setShowLoginModal(true)}
                  className="bg-zinc-900 text-white px-6 py-2 rounded-full hover:bg-zinc-800 transition-all font-bold text-xs"
                >
                  Login
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-20 pb-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto"
          >
            <span className="inline-block py-1 px-3 rounded-full bg-zinc-100 text-zinc-600 text-xs font-semibold tracking-wider uppercase mb-6">
              Professional Printing Services
            </span>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-zinc-900 mb-8">
              High-Quality A4 Printing <span className="text-zinc-400">&</span> Thermal Binding
            </h1>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mb-10"
            >
              <a 
                href="#calculator" 
                className="inline-flex items-center gap-3 bg-zinc-900 text-white px-10 py-5 rounded-full font-black text-xl hover:bg-zinc-800 transition-all shadow-2xl shadow-zinc-900/40 active:scale-95 group"
              >
                <Sparkles className="w-6 h-6 text-emerald-400" />
                ORDER NOW
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </a>
            </motion.div>

            <p className="text-lg text-zinc-600 mb-10 leading-relaxed">
              Fast, reliable, and affordable printing solutions for students, professionals, and businesses. 
              From simple black & white documents to vibrant color reports and professional thermal binding.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a href="#calculator" className="w-full sm:w-auto bg-zinc-900 text-white px-8 py-4 rounded-full font-semibold hover:bg-zinc-800 transition-all flex items-center justify-center gap-2 group">
                Estimate Cost <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>
              <a href="#services" className="w-full sm:w-auto bg-white border border-zinc-200 text-zinc-900 px-8 py-4 rounded-full font-semibold hover:bg-zinc-50 transition-all">
                View Services
              </a>
            </div>
          </motion.div>
        </div>
        
        {/* Background Accents */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full -z-0 pointer-events-none opacity-20">
          <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-zinc-200 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-zinc-100 rounded-full blur-3xl" />
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight mb-4">Our Core Services</h2>
            <p className="text-zinc-500 max-w-2xl mx-auto">We specialize in essential document services with a focus on quality and quick turnaround.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                title: "A4 Black & White",
                description: "Crisp, clear text for essays, reports, and administrative documents.",
                icon: <FileText className="w-6 h-6" />,
                price: "Single: ₹2 | Double: ₹3"
              },
              {
                title: "A4 Full Colour",
                description: "Vibrant colors for presentations, portfolios, and marketing materials.",
                icon: <Printer className="w-6 h-6" />,
                price: "Single: ₹10 | Double: ₹15"
              },
              {
                title: "Thermal Binding",
                description: "Professional finish with durable thermal binding for a book-like feel.",
                icon: <Layers className="w-6 h-6" />,
                price: "From ₹39.00/book"
              }
            ].map((service, idx) => (
              <motion.div 
                key={idx}
                whileHover={{ y: -5 }}
                className="p-8 rounded-2xl border border-zinc-100 bg-zinc-50/50 hover:bg-white hover:shadow-xl hover:shadow-zinc-200/50 transition-all"
              >
                <div className="w-12 h-12 bg-zinc-900 rounded-xl flex items-center justify-center text-white mb-6">
                  {service.icon}
                </div>
                <h3 className="text-xl font-bold mb-3">{service.title}</h3>
                <p className="text-zinc-600 mb-6 text-sm leading-relaxed">{service.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-900 font-semibold text-sm">{service.price}</span>
                  <button 
                    onClick={() => document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' })}
                    className="text-xs font-bold text-zinc-400 hover:text-zinc-900 flex items-center gap-1 transition-colors"
                  >
                    Upload <Upload className="w-3 h-3" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Offers Section */}
      <section id="offers" className="py-24 bg-zinc-900 text-white overflow-hidden relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-12">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-widest mb-6">
                <Sparkles className="w-3 h-3" />
                Limited Time Offers
              </div>
              <h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-6">
                Get Rewarded for <br />
                <span className="text-emerald-400">Your Large Orders</span>
              </h2>
              <p className="text-zinc-400 text-lg leading-relaxed mb-8">
                We value our regular customers and large projects. Complete these milestones and receive a premium water bottle on us!
              </p>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full md:w-auto">
              {[
                {
                  title: "Binding Special",
                  requirement: "Order 5+ Bindings",
                  reward: "Free Water Bottle",
                  icon: <Layers className="w-6 h-6" />,
                  color: "bg-emerald-500"
                },
                {
                  title: "Bulk Printing",
                  requirement: "Order 100+ Pages",
                  reward: "Free Water Bottle",
                  icon: <FileText className="w-6 h-6" />,
                  color: "bg-blue-500"
                }
              ].map((offer, idx) => (
                <motion.div 
                  key={idx}
                  whileHover={{ scale: 1.02 }}
                  className="bg-zinc-800/50 border border-zinc-700 p-8 rounded-[2.5rem] relative overflow-hidden group"
                >
                  <div className={`w-12 h-12 ${offer.color} rounded-2xl flex items-center justify-center text-white mb-6 shadow-lg shadow-black/20`}>
                    {offer.icon}
                  </div>
                  <h3 className="text-xl font-bold mb-2">{offer.title}</h3>
                  <p className="text-zinc-400 text-sm mb-6">{offer.requirement}</p>
                  
                  <div className="flex items-center gap-3 py-3 px-4 bg-zinc-900/50 rounded-2xl border border-zinc-700/50">
                    <Gift className="w-4 h-4 text-emerald-400" />
                    <span className="text-sm font-bold text-white">{offer.reward}</span>
                  </div>
                  
                  {/* Decorative background element */}
                  <div className={`absolute -right-4 -bottom-4 w-24 h-24 ${offer.color} opacity-5 blur-2xl group-hover:opacity-10 transition-opacity`} />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
        
        {/* Background Pattern */}
        <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-emerald-500/5 to-transparent pointer-events-none" />
      </section>

      {/* Calculator Section */}
      <section id="calculator" className="py-24 bg-zinc-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl font-bold tracking-tight mb-6">Instant Price Calculator</h2>
              <p className="text-zinc-600 mb-8 leading-relaxed">
                Get an immediate estimate for your printing project. No hidden fees, just transparent pricing based on your specific requirements.
              </p>
              
              <div className="space-y-6">
                <div className="flex items-start gap-4">
                  <div className="mt-1 bg-zinc-200 p-1 rounded-full">
                    <CheckCircle2 className="w-4 h-4 text-zinc-900" />
                  </div>
                  <div>
                    <h4 className="font-semibold">Bulk Discounts</h4>
                    <p className="text-sm text-zinc-500">Contact us for orders over 500 pages for special rates.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="mt-1 bg-zinc-200 p-1 rounded-full">
                    <Clock className="w-4 h-4 text-zinc-900" />
                  </div>
                  <div>
                    <h4 className="font-semibold">Fast Turnaround</h4>
                    <p className="text-sm text-zinc-500">Most orders ready within 2-4 hours.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="mt-1 bg-zinc-200 p-1 rounded-full">
                    <ShieldCheck className="w-4 h-4 text-zinc-900" />
                  </div>
                  <div>
                    <h4 className="font-semibold">Quality Guaranteed</h4>
                    <p className="text-sm text-zinc-500">We use premium 80gsm paper for all standard prints.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-8 md:p-10 rounded-3xl shadow-2xl shadow-zinc-200/50 border border-zinc-100">
              <div className="flex items-center gap-3 mb-8">
                <Calculator className="w-6 h-6 text-zinc-900" />
                <h3 className="text-xl font-bold">Estimate Your Order</h3>
              </div>

              <div className="space-y-8">
                {/* Print Type Selection - Only show if no file uploaded */}
                {!file && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <button 
                        onClick={() => setPrintType('BW')}
                        className={`py-4 rounded-xl border-2 transition-all font-medium ${printType === 'BW' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-100 bg-zinc-50 text-zinc-600 hover:border-zinc-200'}`}
                      >
                        Black & White
                      </button>
                      <button 
                        onClick={() => setPrintType('COLOUR')}
                        className={`py-4 rounded-xl border-2 transition-all font-medium ${printType === 'COLOUR' ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-100 bg-zinc-50 text-zinc-600 hover:border-zinc-200'}`}
                      >
                        Full Colour
                      </button>
                    </div>
                  </div>
                )}

                {/* Sides Selection */}
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => setIsDoubleSided(false)}
                    className={`py-3 rounded-xl border-2 transition-all text-sm font-semibold ${!isDoubleSided ? 'border-zinc-900 bg-zinc-50 text-zinc-900' : 'border-zinc-100 bg-white text-zinc-400 hover:border-zinc-200'}`}
                  >
                    Single Sided
                  </button>
                  <button 
                    onClick={() => setIsDoubleSided(true)}
                    className={`py-3 rounded-xl border-2 transition-all text-sm font-semibold ${isDoubleSided ? 'border-zinc-900 bg-zinc-50 text-zinc-900' : 'border-zinc-100 bg-white text-zinc-400 hover:border-zinc-200'}`}
                  >
                    Double Sided
                  </button>
                </div>

                {/* Pages & Copies */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <label className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Pages per Copy</label>
                    <div className="flex items-center justify-between bg-zinc-50 p-2 rounded-xl border border-zinc-100">
                      <button onClick={() => setPages(Math.max(1, pages - 1))} className="p-2 hover:bg-zinc-200 rounded-lg transition-colors">
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-bold text-lg">{pages}</span>
                      <button onClick={() => setPages(pages + 1)} className="p-2 hover:bg-zinc-200 rounded-lg transition-colors">
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <label className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Number of Copies</label>
                    <div className="flex items-center justify-between bg-zinc-50 p-2 rounded-xl border border-zinc-100">
                      <button onClick={() => setCopies(Math.max(1, copies - 1))} className="p-2 hover:bg-zinc-200 rounded-lg transition-colors">
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-bold text-lg">{copies}</span>
                      <button onClick={() => setCopies(copies + 1)} className="p-2 hover:bg-zinc-200 rounded-lg transition-colors">
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* File Status in Calculator */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">Document Status</label>
                  {file ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 bg-zinc-50 border border-zinc-200 rounded-2xl">
                        <div className="flex items-center gap-3 overflow-hidden">
                          <div className="w-10 h-10 bg-white rounded-xl border border-zinc-100 flex items-center justify-center shrink-0">
                            <File className="w-5 h-5 text-zinc-900" />
                          </div>
                          <div className="overflow-hidden">
                            <p className="text-sm font-bold truncate text-zinc-900">{file.name}</p>
                            <p className="text-xs text-zinc-500 uppercase tracking-tighter font-medium">Attached & Validated</p>
                          </div>
                        </div>
                        <button 
                          onClick={removeFile}
                          className="p-2 hover:bg-zinc-200 rounded-lg transition-colors text-zinc-400 hover:text-zinc-900"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      {!isConfirmed ? (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-5 bg-zinc-900 text-white rounded-2xl space-y-4"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-8 h-8 bg-zinc-800 rounded-lg flex items-center justify-center shrink-0">
                              <Layers className="w-4 h-4 text-emerald-400" />
                            </div>
                            <p className="text-sm leading-relaxed">
                              Select pages to print in color. Enter page numbers (e.g., 10, 15-20). All other pages will be black-and-white.
                            </p>
                          </div>
                          <input 
                            type="text" 
                            value={colorPagesInput}
                            onChange={(e) => setColorPagesInput(e.target.value)}
                            placeholder="e.g. 1, 5-8, 12"
                            className="w-full bg-zinc-800 border-none rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 transition-all placeholder:text-zinc-500"
                          />
                          <div className="pt-2">
                            <p className="text-[10px] text-zinc-400 uppercase tracking-widest mb-3">Review your selection. After confirmation, the cost will be calculated based on the color pages.</p>
                            <button 
                              onClick={() => setIsConfirmed(true)}
                              className="w-full bg-emerald-500 text-zinc-900 py-3 rounded-xl font-bold text-sm hover:bg-emerald-400 transition-all"
                            >
                              Confirm Selection
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="p-5 bg-emerald-50 border border-emerald-100 rounded-2xl"
                        >
                          <div className="flex justify-between items-center mb-4">
                            <h4 className="text-emerald-900 font-bold text-sm uppercase tracking-wider">Order Summary</h4>
                            <button 
                              onClick={() => setIsConfirmed(false)}
                              className="text-xs font-bold text-emerald-700 hover:underline"
                            >
                              Edit Selection
                            </button>
                          </div>
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-emerald-700">Total Pages</span>
                              <span className="font-bold text-emerald-900">{pages}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-emerald-700">Color Pages</span>
                              <span className="font-bold text-emerald-900">{stats.colorCount}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-emerald-700">B/W Pages</span>
                              <span className="font-bold text-emerald-900">{stats.bwCount}</span>
                            </div>
                            <div className="pt-2 mt-2 border-t border-emerald-200 flex justify-between text-base">
                              <span className="font-bold text-emerald-900">Total Price</span>
                              <span className="font-bold text-emerald-900">₹{stats.totalPrice}</span>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  ) : (
                    <div
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      className={`relative border-2 border-dashed rounded-2xl p-8 transition-all flex flex-col items-center justify-center gap-3 cursor-pointer ${
                        isDragging 
                          ? 'border-zinc-900 bg-zinc-50 scale-[1.02]' 
                          : 'border-zinc-200 bg-zinc-50/50 hover:border-zinc-300 hover:bg-zinc-50'
                      }`}
                    >
                      <input
                        type="file"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        accept=".pdf,.doc,.docx,.jpg,.png"
                      />
                      <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center text-zinc-400">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-semibold text-zinc-900">Click to upload or drag and drop</p>
                        <p className="text-xs text-zinc-500 mt-1">PDF, DOCX, JPG or PNG (max. 50MB)</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Binding Toggle */}
                <div className="space-y-3">
                  <div 
                    onClick={() => setNeedsBinding(!needsBinding)}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between ${needsBinding ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-100 bg-white hover:border-zinc-200'}`}
                  >
                    <div className="flex items-center gap-3">
                      <Layers className={`w-5 h-5 ${needsBinding ? 'text-zinc-900' : 'text-zinc-400'}`} />
                      <div>
                        <p className="font-bold text-sm">Thermal Binding</p>
                        <p className="text-xs text-zinc-500">Add professional finish</p>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${needsBinding ? 'bg-zinc-900 border-zinc-900' : 'border-zinc-200'}`}>
                      {needsBinding && <CheckCircle2 className="w-4 h-4 text-white" />}
                    </div>
                  </div>

                  <AnimatePresence>
                    {needsBinding && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2">
                          <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Binding Details</label>
                          <textarea 
                            value={bindingInstructions}
                            onChange={(e) => setBindingInstructions(e.target.value)}
                            placeholder="Specify if you need one-sided or two-sided binding, or any other instructions..."
                            className="w-full bg-white border border-zinc-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-zinc-900 transition-all resize-none"
                            rows={3}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Total Display */}
                <div className="pt-6 border-t border-zinc-100">
                  <div className="flex justify-between items-end mb-6">
                    <span className="text-zinc-500 font-medium">Estimated Total</span>
                    <span className="text-4xl font-bold tracking-tight">₹{stats.totalPrice}</span>
                  </div>
                  <div className="relative group">
                    <button 
                      onClick={() => setShowPaymentModal(true)}
                      disabled={!file || !isConfirmed}
                      className={`w-full py-5 rounded-2xl font-bold text-lg transition-all shadow-lg active:scale-[0.98] ${
                        file && isConfirmed
                          ? 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-zinc-900/20' 
                          : 'bg-zinc-100 text-zinc-400 cursor-not-allowed shadow-none'
                      }`}
                    >
                      {!file ? 'Upload File to Continue' : !isConfirmed ? 'Confirm Selection to Continue' : 'Proceed to Order'}
                    </button>
                    {(!file || !isConfirmed) && (
                      <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-zinc-800 text-white text-[10px] py-1.5 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                        {!file ? 'Please upload a document first' : 'Please confirm your page selection'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Delivery Section */}
      <section id="delivery" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-zinc-50 rounded-[3rem] p-8 md:p-16 border border-zinc-100 relative overflow-hidden">
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 text-white text-[10px] font-bold uppercase tracking-widest mb-6">
                  <Truck className="w-3 h-3" />
                  Delivery Information
                </div>
                <h2 className="text-4xl font-bold tracking-tight mb-6">Fast & Reliable Delivery</h2>
                <p className="text-zinc-600 text-lg leading-relaxed mb-8">
                  We understand that your documents are important. That's why we offer multiple delivery options to suit your needs in Hyderabad.
                </p>
                
                <div className="space-y-6">
                  {[
                    { title: "Standard Delivery", time: "Next Day", desc: "Free for orders above ₹500", icon: <Clock className="w-5 h-5" /> },
                    { title: "Express Delivery", time: "Same Day", desc: "Available for orders placed before 12 PM", icon: <Sparkles className="w-5 h-5" /> },
                    { title: "Self Pickup", time: "Instant", desc: "Collect from our studio at The Replus, Hyderabad", icon: <MapPin className="w-5 h-5" /> }
                  ].map((item, idx) => (
                    <div key={idx} className="flex gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl border border-zinc-200 flex items-center justify-center shrink-0 shadow-sm">
                        {item.icon}
                      </div>
                      <div>
                        <h4 className="font-bold text-zinc-900">{item.title} — <span className="text-emerald-600">{item.time}</span></h4>
                        <p className="text-sm text-zinc-500">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="relative">
                <div className="aspect-square bg-zinc-200 rounded-[2.5rem] overflow-hidden relative group">
                  <img 
                    src="https://picsum.photos/seed/delivery/800/800" 
                    alt="Delivery Service" 
                    className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-900/60 to-transparent" />
                  <div className="absolute bottom-8 left-8 right-8">
                    <div className="bg-white/10 backdrop-blur-md border border-white/20 p-6 rounded-2xl">
                      <p className="text-white font-bold text-lg mb-1">Track Your Order</p>
                      <p className="text-white/70 text-sm">Real-time updates via WhatsApp and Email for every milestone.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Reviews Section */}
      <section id="reviews" className="py-24 bg-zinc-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight mb-4">What Our Customers Say</h2>
            <p className="text-zinc-500 max-w-2xl mx-auto">We take pride in our work. Here are some reviews from our community.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { name: "Rahul Sharma", role: "Student", text: "The thermal binding is top-notch! My thesis looks like a published book. Highly recommended for students.", rating: 5 },
              { name: "Priya V.", role: "Architect", text: "Vibrant colors and crisp prints. They handled my portfolio with great care. The next-day delivery is a lifesaver.", rating: 5 },
              { name: "Anil Kumar", role: "Business Owner", text: "Affordable and professional. The bulk discounts for my marketing flyers were excellent. Great service!", rating: 4 }
            ].map((review, idx) => (
              <motion.div 
                key={idx}
                whileHover={{ y: -5 }}
                className="p-8 rounded-[2rem] bg-white border border-zinc-100 shadow-sm hover:shadow-xl transition-all"
              >
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'text-amber-400 fill-amber-400' : 'text-zinc-200'}`} />
                  ))}
                </div>
                <p className="text-zinc-600 mb-6 italic leading-relaxed">"{review.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center font-bold text-zinc-400">
                    {review.name[0]}
                  </div>
                  <div>
                    <h4 className="font-bold text-zinc-900 text-sm">{review.name}</h4>
                    <p className="text-xs text-zinc-500">{review.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-zinc-900 rounded-[3rem] p-8 md:p-16 text-white overflow-hidden relative">
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-16">
              <div>
                <h2 className="text-4xl font-bold mb-6">Ready to start your project?</h2>
                <p className="text-zinc-400 mb-10 text-lg">
                  Visit our studio or get in touch for custom quotes and large volume orders. We're here to help you look professional.
                </p>
                
                <div className="space-y-6">
                  <a 
                    href="https://wa.me/919392673014" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-4 group cursor-pointer"
                  >
                    <div className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center group-hover:bg-emerald-500 transition-colors">
                      <WhatsAppIcon className="w-5 h-5" />
                    </div>
                    <span className="group-hover:text-emerald-400 transition-colors">+91 9392673014 (WhatsApp)</span>
                  </a>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center">
                      <Mail className="w-5 h-5" />
                    </div>
                    <span>withprint231@gmail.com</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <span>Hyderabad, The Replus</span>
                  </div>
                </div>
              </div>

              <form className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input type="text" placeholder="Your Name" className="w-full bg-zinc-800 border-none rounded-2xl p-4 focus:ring-2 focus:ring-zinc-700 transition-all" />
                  <input type="email" placeholder="Email Address" className="w-full bg-zinc-800 border-none rounded-2xl p-4 focus:ring-2 focus:ring-zinc-700 transition-all" />
                </div>
                <input type="text" placeholder="Subject" className="w-full bg-zinc-800 border-none rounded-2xl p-4 focus:ring-2 focus:ring-zinc-700 transition-all" />
                <textarea placeholder="Tell us about your project..." rows={4} className="w-full bg-zinc-800 border-none rounded-2xl p-4 focus:ring-2 focus:ring-zinc-700 transition-all resize-none"></textarea>
                <button className="w-full bg-white text-zinc-900 py-4 rounded-2xl font-bold hover:bg-zinc-100 transition-all">
                  Send Message
                </button>
              </form>
            </div>

            {/* Decorative element */}
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-zinc-800 rounded-full blur-3xl opacity-50" />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-zinc-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-8">
            <div className="flex items-center gap-2">
              <div className="bg-zinc-900 p-1.5 rounded-lg">
                <Printer className="w-4 h-4 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight">PrintPro</span>
            </div>
            <p className="text-zinc-500 text-sm">© 2026 PrintPro Services. All rights reserved.</p>
            <div className="flex gap-6 text-sm font-medium text-zinc-400">
              <a href="#" className="hover:text-zinc-900 transition-colors">Privacy</a>
              <a href="#" className="hover:text-zinc-900 transition-colors">Terms</a>
              <a href="#" className="hover:text-zinc-900 transition-colors">Cookies</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <motion.a
        href="https://wa.me/919392673014"
        target="_blank"
        rel="noopener noreferrer"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className="fixed bottom-8 right-8 z-[90] bg-emerald-500 text-white p-4 rounded-full shadow-2xl shadow-emerald-500/40 flex items-center justify-center"
        title="Chat on WhatsApp"
      >
        <WhatsAppIcon className="w-6 h-6" />
      </motion.a>

      {/* Floating AI Assistant Button */}
      <motion.button
        onClick={() => setShowAiAssistant(!showAiAssistant)}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className={`fixed bottom-8 left-8 z-[90] p-4 rounded-full shadow-2xl transition-all flex items-center justify-center ${
          showAiAssistant ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-900 border border-zinc-100'
        }`}
        title="Smart Assistant"
      >
        {showAiAssistant ? <X className="w-6 h-6" /> : <Sparkles className="w-6 h-6 text-indigo-500" />}
      </motion.button>

      {/* AI Assistant Panel */}
      <AnimatePresence>
        {showAiAssistant && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-28 left-8 z-[90] w-[calc(100vw-4rem)] sm:w-96 bg-white rounded-[2rem] shadow-2xl border border-zinc-100 overflow-hidden flex flex-col"
          >
            <div className="p-6 bg-zinc-900 text-white flex items-center gap-3">
              <div className="bg-indigo-500 p-2 rounded-xl">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm">Smart Print Assistant</h3>
                <p className="text-[10px] text-zinc-400 uppercase tracking-widest">Powered by Gemini AI</p>
              </div>
            </div>

            <div className="flex-1 h-[400px] overflow-y-auto p-6 space-y-4 custom-scrollbar bg-zinc-50/50">
              {aiMessages.map((msg, idx) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] p-4 rounded-2xl text-sm ${
                    msg.role === 'user' 
                      ? 'bg-zinc-900 text-white rounded-tr-none' 
                      : 'bg-white border border-zinc-100 text-zinc-700 shadow-sm rounded-tl-none'
                  }`}>
                    {msg.text}
                  </div>
                </motion.div>
              ))}
              {isAiLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-zinc-100 p-4 rounded-2xl rounded-tl-none shadow-sm">
                    <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
                  </div>
                </div>
              )}
              <div ref={aiChatEndRef} />
            </div>

            <form onSubmit={handleAiChat} className="p-4 border-t border-zinc-100 bg-white flex gap-2">
              <input
                type="text"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Ask me anything..."
                className="flex-1 bg-zinc-50 border border-zinc-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-zinc-900 outline-none transition-all"
              />
              <button
                type="submit"
                disabled={isAiLoading || !aiInput.trim()}
                className="bg-zinc-900 text-white p-3 rounded-xl hover:bg-zinc-800 disabled:opacity-50 transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Login Modal */}
      <AnimatePresence>
        {showLoginModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLoginModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 md:p-12">
                <div className="flex justify-between items-center mb-8">
                  <div className="bg-zinc-900 p-3 rounded-2xl">
                    <Lock className="w-6 h-6 text-white" />
                  </div>
                  <button 
                    onClick={() => setShowLoginModal(false)}
                    className="p-2 hover:bg-zinc-100 rounded-xl transition-colors text-zinc-400"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <h2 className="text-3xl font-bold tracking-tight text-zinc-900 mb-2">
                  {otpSent ? 'Verify OTP' : 'Welcome Back'}
                </h2>
                <p className="text-zinc-500 mb-8">
                  {otpSent 
                    ? `Enter the 6-digit code sent to ${loginData.phone}` 
                    : 'Enter your phone number to access your account.'}
                </p>
                
                <form onSubmit={handleLogin} className="space-y-4">
                  {!otpSent ? (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-400 uppercase tracking-widest ml-1">Phone Number</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">+91</span>
                        <input 
                          required
                          type="tel" 
                          pattern="[0-9]{10}"
                          value={loginData.phone}
                          onChange={(e) => setLoginData({...loginData, phone: e.target.value.replace(/\D/g, '').slice(0, 10)})}
                          placeholder="9392673014" 
                          className="w-full bg-zinc-50 border border-zinc-100 rounded-2xl p-4 pl-14 focus:ring-2 focus:ring-zinc-900 transition-all outline-none" 
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-zinc-400 uppercase tracking-widest ml-1">One-Time Password</label>
                      <input 
                        required
                        type="text" 
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        value={loginData.otp}
                        onChange={(e) => setLoginData({...loginData, otp: e.target.value.replace(/\D/g, '').slice(0, 6)})}
                        placeholder="••••••" 
                        className="w-full bg-zinc-50 border border-zinc-100 rounded-2xl p-4 text-center text-2xl tracking-[1em] focus:ring-2 focus:ring-zinc-900 transition-all outline-none" 
                      />
                      <button 
                        type="button"
                        onClick={() => setOtpSent(false)}
                        className="text-xs font-bold text-zinc-400 hover:text-zinc-900 mt-2 ml-1"
                      >
                        Change Phone Number
                      </button>
                    </div>
                  )}
                  
                  <div className="pt-4">
                    <button 
                      type="submit"
                      className="w-full bg-zinc-900 text-white py-5 rounded-2xl font-bold text-lg hover:bg-zinc-800 transition-all shadow-xl shadow-zinc-900/20 active:scale-[0.98]"
                    >
                      {otpSent ? 'Verify & Sign In' : 'Get OTP'}
                    </button>
                  </div>
                </form>

                {!otpSent && (
                  <>
                    <div className="relative my-8">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-zinc-100"></div>
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-white px-4 text-zinc-400 font-bold tracking-widest">Or continue with</span>
                      </div>
                    </div>

                    <button 
                      onClick={handleGoogleLogin}
                      className="w-full bg-white border border-zinc-200 text-zinc-900 py-4 rounded-2xl font-bold text-lg hover:bg-zinc-50 transition-all flex items-center justify-center gap-3 shadow-sm active:scale-[0.98]"
                    >
                      <svg className="w-6 h-6" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                      </svg>
                      Google Account
                    </button>
                  </>
                )}
                
                <div className="mt-8 text-center">
                  <p className="text-sm text-zinc-500">
                    Don't have an account? <button className="font-bold text-zinc-900 hover:underline">Create one</button>
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPaymentModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 md:p-10">
                <div className="flex justify-between items-center mb-8">
                  <div className="bg-zinc-900 p-3 rounded-2xl">
                    <CreditCard className="w-6 h-6 text-white" />
                  </div>
                  <button 
                    onClick={() => setShowPaymentModal(false)}
                    className="p-2 hover:bg-zinc-100 rounded-xl transition-colors text-zinc-400"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <h2 className="text-3xl font-bold tracking-tight text-zinc-900 mb-2">Complete Payment</h2>
                <p className="text-zinc-500 mb-8">Scan the QR code or use the UPI ID below to complete your order.</p>
                
                <div className="bg-zinc-50 border border-zinc-100 rounded-3xl p-8 mb-8 flex flex-col items-center justify-center">
                  <div className="w-48 h-48 bg-white border-2 border-zinc-100 rounded-2xl flex items-center justify-center mb-6 shadow-sm">
                    <QrCode className="w-32 h-32 text-zinc-900 opacity-10" />
                    <div className="absolute text-center">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">QR Code</p>
                      <p className="text-[10px] text-zinc-300">Placeholder</p>
                    </div>
                  </div>
                  
                  <div className="w-full space-y-4">
                    <div className="text-center">
                      <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1">UPI ID</p>
                      <div className="bg-white border border-zinc-100 rounded-xl p-3 flex items-center justify-between">
                        <span className="font-mono font-bold text-zinc-900">9392673014@axl</span>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText('9392673014@axl');
                            alert('UPI ID copied to clipboard!');
                          }}
                          className="text-[10px] font-bold text-indigo-500 hover:text-indigo-600 uppercase tracking-wider"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                    
                    <div className="text-center">
                      <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1">Amount to Pay</p>
                      <p className="text-3xl font-bold text-zinc-900">₹{stats.totalPrice}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <a 
                    href={`upi://pay?pa=9392673014@axl&pn=Make%20my%20print&am=${stats.totalPrice}&cu=INR&tn=Printing%20Order`}
                    className="w-full bg-indigo-600 text-white py-5 rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-600/20 active:scale-[0.98] flex items-center justify-center gap-3"
                  >
                    <Phone className="w-5 h-5" />
                    Pay via UPI App
                  </a>
                  <button 
                    onClick={() => {
                      alert('Order placed successfully! Please share the payment screenshot on WhatsApp.');
                      setShowPaymentModal(false);
                    }}
                    className="w-full bg-zinc-900 text-white py-4 rounded-2xl font-bold text-lg hover:bg-zinc-800 transition-all shadow-xl shadow-zinc-900/20 active:scale-[0.98]"
                  >
                    I've Paid (Manual)
                  </button>
                  <button 
                    onClick={() => setShowPaymentModal(false)}
                    className="w-full py-3 text-sm font-bold text-zinc-400 hover:text-zinc-900 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Orders Modal */}
      <AnimatePresence>
        {showOrdersModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowOrdersModal(false)}
              className="absolute inset-0 bg-zinc-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 md:p-12">
                <div className="flex justify-between items-center mb-8">
                  <div className="bg-zinc-900 p-3 rounded-2xl">
                    <FileText className="w-6 h-6 text-white" />
                  </div>
                  <button 
                    onClick={() => setShowOrdersModal(false)}
                    className="p-2 hover:bg-zinc-100 rounded-xl transition-colors text-zinc-400"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <h2 className="text-3xl font-bold tracking-tight text-zinc-900 mb-2">Order History</h2>
                <p className="text-zinc-500 mb-8">Review your past printing projects and their current status.</p>
                
                <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {MOCK_ORDERS.map((order) => (
                    <div key={order.id} className="p-6 bg-zinc-50 border border-zinc-100 rounded-3xl hover:border-zinc-200 transition-all">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                        <div>
                          <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">{order.date}</p>
                          <h4 className="text-lg font-bold text-zinc-900">{order.id}</h4>
                        </div>
                        <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          order.status === 'Delivered' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {order.status}
                        </div>
                      </div>
                      <div className="flex justify-between items-end">
                        <p className="text-sm text-zinc-600 max-w-[200px]">{order.items}</p>
                        <div className="flex flex-col items-end gap-2">
                          <p className="text-xl font-bold text-zinc-900">{order.total}</p>
                          {order.status === 'Delivered' && (
                            <button 
                              onClick={() => alert('Thank you! Redirecting to review form...')}
                              className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 hover:text-emerald-700 uppercase tracking-wider bg-emerald-50 px-2 py-1 rounded-lg transition-colors"
                            >
                              <MessageSquare className="w-3 h-3" />
                              Review
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 pt-8 border-t border-zinc-100 text-center">
                  <button 
                    onClick={() => setShowOrdersModal(false)}
                    className="text-sm font-bold text-zinc-400 hover:text-zinc-900 transition-colors"
                  >
                    Close History
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <div id="recaptcha-container"></div>
    </div>
  );
}

"use client";
import {useState} from "react";
export function CalendarExport({id,ics}:{id:string;ics:string}){
 const [message,setMessage]=useState("");
 async function openCalendar(){
  setMessage("");
  const file=new File([ics],`reppilot-lunch-${id}.ics`,{type:"text/calendar"});
  const native=/RepPilotNative\//.test(navigator.userAgent);
  try{
   if(navigator.share && navigator.canShare?.({files:[file]})){
    await navigator.share({files:[file]});
    return;
   }
   if(native){setMessage("This device cannot share calendar files here. Choose Email calendar file to me below, then open the attachment in your mail app.");return;}
   const url=URL.createObjectURL(file);
   const link=document.createElement("a");link.href=url;link.download=file.name;document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(error){
   if(error instanceof Error && error.name==="AbortError")return;
   setMessage("Calendar sharing could not open. Use Email calendar file to me below.");
  }
 }
 return <><button type="button" onClick={openCalendar} className="inline-flex min-h-11 items-center rounded-xl border border-[#10263E] px-4 py-2 text-sm font-semibold text-[#10263E]">Add to calendar / download (.ics)</button>{message?<p role="status" className="mt-2 text-sm text-amber-900">{message}</p>:null}</>;
}

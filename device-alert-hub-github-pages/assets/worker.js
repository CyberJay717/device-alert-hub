'use strict';
importScripts('engine.js');
self.onmessage=e=>{try{self.postMessage({ok:true,result:DAH.parse(e.data)});}catch(err){self.postMessage({ok:false,error:err.message});}};

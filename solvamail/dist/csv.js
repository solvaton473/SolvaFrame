// Contact exchange uses comma-delimited UTF-8. Consent cannot be granted by importing a file.
((root)=>{
  "use strict";
  const limit=500;
  function validEmail(email){
    const parts=email.split("@");
    if(email.length>254||parts.length!==2)return false;
    const [user,host]=parts,labels=host.split(".");
    if(!/^[a-z0-9.!#$%&'*+\/=?^_\x60{|}~-]{1,64}$/i.test(user)||user.startsWith(".")||user.endsWith(".")||user.includes(".."))return false;
    return labels.length>1&&/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/i.test(labels.at(-1))&&
      labels.every(l=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(l));
  }
  function parse(input){
    if(typeof input!=="string"||input.length>1000000)throw Error("Choose a UTF-8 CSV under one million characters.");
    const text=input.replace(/^\uFEFF/,"");
    if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\uFFFD]/.test(text))throw Error("Use a plain UTF-8 CSV file.");
    let cursor=0,header=null,number=0;
    const contacts=new Map();
    while(cursor<text.length){
      const row=[];
      for(;;){
        if(row.length>=4)throw Error("Unexpected columns in the CSV.");
        let field="";
        if(text[cursor]==='"'){
          cursor++;
          for(;;){
            const end=text.indexOf('"',cursor);
            if(end===-1)throw Error("Unclosed quotation mark in CSV.");
            field+=text.slice(cursor,end);cursor=end+1;
            if(text[cursor]!=='"')break;
            field+='"';cursor++;
          }
          if(cursor<text.length&&!",\r\n".includes(text[cursor]))throw Error("Unexpected text after a quoted CSV field.");
        }else{
          const first=cursor;
          while(cursor<text.length&&!",\r\n".includes(text[cursor])){
            if(text[cursor]==='"')throw Error("Unexpected quotation mark in CSV.");
            cursor++;
          }
          field=text.slice(first,cursor);
        }
        row.push(field.trim());
        if(text[cursor]!==",")break;
        cursor++;
      }
      if(text[cursor]==="\r")cursor++;
      if(text[cursor]==="\n")cursor++;
      if(row.length===1&&!row[0])continue;
      if(!header){
        header=row.map(col=>col.toLowerCase());
        if(!["email","name","tags"].every(col=>header.includes(col))||new Set(header).size!==header.length||
           header.some(col=>!["email","name","tags","consent"].includes(col)))
          throw Error("CSV headers must include name, email and tags. Only consent is optional.");
        continue;
      }
      if(++number>limit)throw Error("Import up to 500 contacts at a time.");
      if(row.length!==header.length)throw Error("Check the column count for contact "+number+".");
      const name=row[header.indexOf("name")].replace(/[\t\r\n]+/g," ");
      const email=row[header.indexOf("email")].toLowerCase();
      const tags=[...new Set(row[header.indexOf("tags")].split(";").map(t=>t.trim()).filter(Boolean))];
      if(!validEmail(email))throw Error("Check the email for contact "+number+".");
      if(name.length>150||tags.length>30||tags.some(t=>t.length>50||/[\r\n\t]/.test(t)))
        throw Error("Contact "+number+" exceeds the limits for names or tags.");
      if(!contacts.has(email))contacts.set(email,{name,email,tags});
    }
    if(!contacts.size)throw Error("Include a header and at least one contact.");
    return [...contacts.values()];
  }
  function cell(value){
    // Quoting alone does not stop spreadsheets from evaluating formulas.
    let s=String(value??"").replace(/[\r\n\t\u0000]/g," ");
    if(/^[\s\u200B-\u200F\u202A-\u202E\u2060-\u206F]*[=+@\-＝＋＠－]/u.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  }
  function exportCSV(contacts){
    if(!Array.isArray(contacts))throw Error("Select contacts to export.");
    const lines=["name,email,tags,consent"];
    for(const c of contacts)lines.push([c.name,c.email,Array.isArray(c.tags)?c.tags.join(";"):"",c.consent===true?"true":"false"].map(cell).join(","));
    return lines.join("\r\n")+"\r\n";
  }
  root.MailCSV={parse,export:exportCSV};
})(typeof window==="undefined"?globalThis:window);

// Must stay one line with no // comments: browsers strip newlines from javascript: URLs
export function buildBookmarklet(profile: Record<string, unknown> | null): string {
  const p = profile || {};
  const data = {
    name: [p.name, "name"], age: [p.age, "\\bage\\b|dob|birth"], gender: [p.gender, "gender|sex"],
    state: [p.state, "state|domicile"], district: [p.district, "district|city"],
    income: [p.annual_income, "income|salary"], caste: [p.caste_category, "caste|category"],
    occupation: [p.occupation, "occupation|job"], disability: [p.disability_status, "disability|handicap"],
    mobile: [p.mobile_number, "mobile|phone"],
  };
  const code = `(function(){var d=${JSON.stringify(data)};document.querySelectorAll('input,select,textarea').forEach(function(el){if(['hidden','file','submit','button','checkbox','radio','password'].indexOf(el.type)>-1)return;var t=[el.name,el.id,el.placeholder].join(' ').toLowerCase();Object.keys(d).some(function(k){var v=d[k][0];if(!v||!new RegExp(d[k][1]).test(t))return false;if(el.tagName==='SELECT'){var o=Array.prototype.find.call(el.options,function(x){return x.text.trim().toLowerCase()===String(v).toLowerCase()});if(!o)return false;el.value=o.value}else{el.value=v}el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.style.backgroundColor='#dcfce7';return true})});alert('Autofill done. Check every highlighted field before you submit.')})()`;
  return "javascript:" + encodeURIComponent(code);
}

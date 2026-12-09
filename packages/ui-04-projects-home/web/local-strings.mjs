const zh={
 subtitle:'整理你的研究项目',manualSource:'手动录入',
 add:'添加文献',edit:'编辑文献信息',title:'标题',authors:'作者（每行一位）',year:'年份',doi:'DOI',publication:'出版物',url:'URL',
 save:'保存',cancel:'取消',duplicate:'发现重复 DOI 或标题和年份，文献已保存',failed:'保存失败，请检查输入或只读状态',
 empty:'还没有项目，先新建一个',importLink:'导入笔记',path:'本机数据：',readOnly:'只读模式：',export:'导出全部数据',exported:'已导出数据',invalid:'请填写标题、有效年份与 HTTP/HTTPS URL',
};
const en={
 subtitle:'Organize your research projects',manualSource:'Entered manually',
 add:'Add paper',edit:'Edit paper metadata',title:'Title',authors:'Authors (one per line)',year:'Year',doi:'DOI',publication:'Publication',url:'URL',
 save:'Save',cancel:'Cancel',duplicate:'Duplicate DOI or title/year found. Paper saved.',failed:'Save failed. Check input or read-only mode.',
 empty:'No projects yet. Create your first project.',importLink:'Import notes',path:'Local data: ',readOnly:'Read-only: ',export:'Export all data',exported:'Data exported',invalid:'Enter a title, valid year and HTTP/HTTPS URL',
};
export const localStrings={en,'zh-CN':zh};
export function metadataSource(libraryType,language,providerSource){
 return libraryType==='local'?localStrings[language].manualSource:providerSource;
}

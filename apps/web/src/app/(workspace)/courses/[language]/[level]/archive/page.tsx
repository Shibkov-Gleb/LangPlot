import{CourseArchive}from'@/components/course-archive';
export default async function Page({params}:{params:Promise<{language:string;level:string}>}){const{language,level}=await params;return <CourseArchive language={language} level={level}/>;}
